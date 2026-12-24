import net from "node:net";
import tls from "node:tls";

function env(name: string, fallback = ""): string {
  return (process.env[name] || fallback).trim();
}

export function ownerMailConfigured(): boolean {
  return Boolean(env("SMTP_HOST") && env("SMTP_USER") && env("SMTP_PASS"));
}

function encodeSubject(subject: string): string {
  if (/^[\x20-\x7e]*$/.test(subject)) return subject;
  return `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`;
}

export function passwordResetMessage(input: {
  to: string;
  name: string;
  password: string;
  from: string;
}): string {
  const from = input.from.includes("<") ? input.from : `HostAI <${input.from}>`;
  const greeting = input.name ? `Здравствуйте, ${input.name}.` : "Здравствуйте.";
  const text = [
    greeting,
    "",
    "Пароль для входа в аналитику HostAI заменён. Предыдущий пароль больше не действует.",
    "",
    `Новый пароль: ${input.password}`,
    "Вход: https://www.hostai.kz/analytics/login",
    "",
    "Если вы не запрашивали замену, напишите на sj@hostai.kz.",
  ].join("\r\n");
  const body = text
    .split("\r\n")
    .map((line) => (line.startsWith(".") ? `.${line}` : line))
    .join("\r\n");
  return [
    `From: ${from}`,
    `To: ${input.to}`,
    `Subject: ${encodeSubject("Новый пароль HostAI")}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    body,
  ].join("\r\n");
}

function mailbox(from: string): string {
  const wrapped = from.match(/<([^>]+)>/);
  return (wrapped?.[1] || from).trim();
}

class SmtpTalk {
  private buf = "";

  constructor(private socket: net.Socket | tls.TLSSocket) {}

  private async readLine(): Promise<string> {
    for (;;) {
      const nl = this.buf.indexOf("\n");
      if (nl >= 0) {
        const line = this.buf.slice(0, nl).replace(/\r$/, "");
        this.buf = this.buf.slice(nl + 1);
        return line;
      }
      const chunk = await new Promise<Buffer>((resolve, reject) => {
        const onData = (data: Buffer) => {
          cleanup();
          resolve(data);
        };
        const onErr = (err: Error) => {
          cleanup();
          reject(err);
        };
        const cleanup = () => {
          this.socket.off("data", onData);
          this.socket.off("error", onErr);
        };
        this.socket.once("data", onData);
        this.socket.once("error", onErr);
      });
      this.buf += chunk.toString("utf8");
    }
  }

  async response(): Promise<string> {
    let last = "";
    for (;;) {
      const line = await this.readLine();
      last = line;
      if (line.length < 4 || line[3] !== "-") return last;
    }
  }

  async expect(code: string): Promise<void> {
    const line = await this.response();
    if (!line.startsWith(code)) throw new Error(`SMTP ${code} expected`);
  }

  command(line: string): void {
    this.socket.write(`${line}\r\n`);
  }
}

export async function sendOwnerPasswordEmail(input: {
  to: string;
  name: string;
  password: string;
}): Promise<void> {
  const host = env("SMTP_HOST");
  const port = Number(env("SMTP_PORT", "587")) || 587;
  const user = env("SMTP_USER");
  const pass = env("SMTP_PASS");
  const from = env("SMTP_FROM", user);
  if (!host || !user || !pass) throw new Error("SMTP is not configured");

  const socket = net.connect({ host, port });
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("error", reject);
  });
  const talk = new SmtpTalk(socket);
  try {
    await talk.expect("220");
    talk.command("EHLO hostai.kz");
    await talk.expect("250");
    talk.command("STARTTLS");
    await talk.expect("220");
    const secure = await new Promise<tls.TLSSocket>((resolve, reject) => {
      const next = tls.connect({ socket, servername: host });
      next.once("secureConnect", () => resolve(next));
      next.once("error", reject);
    });
    const secureTalk = new SmtpTalk(secure);
    secureTalk.command("EHLO hostai.kz");
    await secureTalk.expect("250");
    secureTalk.command("AUTH LOGIN");
    await secureTalk.expect("334");
    secureTalk.command(Buffer.from(user).toString("base64"));
    await secureTalk.expect("334");
    secureTalk.command(Buffer.from(pass).toString("base64"));
    await secureTalk.expect("235");
    secureTalk.command(`MAIL FROM:<${mailbox(from)}>`);
    await secureTalk.expect("250");
    secureTalk.command(`RCPT TO:<${input.to}>`);
    await secureTalk.expect("250");
    secureTalk.command("DATA");
    await secureTalk.expect("354");
    const message = passwordResetMessage({
      to: input.to,
      name: input.name,
      password: input.password,
      from,
    });
    secure.write(`${message}\r\n.\r\n`);
    await secureTalk.expect("250");
    secureTalk.command("QUIT");
    secure.end();
  } catch (err) {
    socket.destroy();
    throw err instanceof Error ? err : new Error("SMTP failed");
  }
}
