import { createServer } from "node:net";

for (const value of process.argv.slice(2)) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) process.exit(2);
  const available = await new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });
  if (!available) {
    console.error(`Порт ${port} занят. Проверьте работающий сервер и остановите его перед запуском.`);
    process.exit(1);
  }
}
