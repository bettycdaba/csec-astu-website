import app from './app.js';

const configuredPort = process.env.PORT?.trim();
const port = configuredPort ? Number(configuredPort) : 3000;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

app.listen(port, () => {
  console.log(`API listening on port ${port}`);
});
