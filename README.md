![Khamsat Requests Bot](./og.jpg)
# Khamsat Requests Bot

A Cloudflare Worker project for a Khamsat requests bot, built with TypeScript and Hono.

## Features

- Runs on Cloudflare Workers
- Uses Hono for request handling
- Written in TypeScript

> Add a short description of the bot’s request-handling features here.

## Requirements

- Node.js and npm
- A Cloudflare account if you plan to deploy the Worker

## Getting started

Clone the repository and install dependencies:

```bash
git clone https://github.com/almodheshplus/khamsatRequestsBot.git
cd khamsatRequestsBot
npm install
```

> **Important:** Before running or deploying the bot, update the bot ID in `wrangler.jsonc` with your own bot ID, And also change `KV Database id` to your own.

Start the local development server:

```bash
npm run dev
```

## Deployment

Deploy the Worker to Cloudflare:

```bash
npm run deploy
```

You may need to authenticate with Cloudflare and configure the project before deploying.

## Cloudflare types

Generate or synchronize types from the Worker configuration:

```bash
npm run cf-typegen
```

## Project structure

```text
.
├── src/                 # Worker source code
├── package.json         # Dependencies and npm scripts
├── tsconfig.json        # TypeScript configuration
├── wrangler.jsonc       # Cloudflare Worker configuration
├── TODO.md              # Planned work
└── LICENSE              # MIT License
```

## Contributing

Contributions and suggestions are welcome. Open an issue to discuss a change, or submit a pull request.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.