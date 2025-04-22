This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
<<<<<<< HEAD
=======

## Docker Usage

### Build and Run the Web Platform (Production)

```sh
docker build -t vocahire-web .
docker run -p 3000:3000 --env-file .env vocahire-web
```

### Using Docker Compose (Recommended for Multi-Service Setup)

From the `vocahire-coach` directory:

```sh
docker compose up --build web
```

This will build and start the web platform in production mode, along with any dependent services defined in `docker-compose.yml`.

- The app will be available at [http://localhost:3000](http://localhost:3000).
- Ensure your `.env` file is properly configured before building.

### Local Development

For local development with hot-reloading, use `npm run dev` outside Docker, or adjust the `docker-compose.yml` to mount source code and set `NODE_ENV=development`.
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
