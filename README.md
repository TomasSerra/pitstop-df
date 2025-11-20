# PitStop - Car Maintenance Tracker

A modern web application for tracking vehicle maintenance and service records. Built with Next.js 16, React 19, TypeScript, and Supabase.

## Features

- Multi-vehicle management
- Maintenance record tracking
- Service scheduling and reminders
- Mileage-based maintenance tracking
- User authentication and profiles
- Responsive design with Tailwind CSS v4
- Modern UI components with shadcn/ui

## Tech Stack

- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4 + shadcn/ui
- **Backend:** Supabase (PostgreSQL + Auth)
- **Deployment:** Vercel

## Prerequisites

- Node.js 18+ or Bun
- pnpm (or npm/yarn)
- A Supabase account (free tier available)

## Getting Started

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd pitstop-df
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Set up Supabase

1. Create a new project at [supabase.com](https://supabase.com)
2. Once created, go to **Settings > API**
3. Copy your **Project URL** and **anon public key**

### 4. Configure environment variables

1. Copy the example environment file:
   ```bash
   cp .env.example .env.local
   ```

2. Edit `.env.local` and add your Supabase credentials:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
   ```

### 5. Set up the database

Execute the SQL scripts in your Supabase SQL Editor (in order):

1. Run `scripts/01-create-tables.sql` - Creates all necessary tables
2. Run `scripts/02-enable-rls.sql` - Enables Row Level Security policies

These scripts will create the following tables:
- `cars` - Vehicle information
- `collections` - Maintenance categories
- `maintenance_items` - Maintenance task templates
- `maintenance_records` - Service history
- `user_preferences` - User settings

### 6. Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
pitstop-df/
├── app/              # Next.js app directory (routes)
├── components/       # React components
│   └── ui/          # shadcn/ui components
├── hooks/           # Custom React hooks
├── lib/             # Utilities and configurations
│   ├── supabase/   # Supabase client/server setup
│   └── utils.ts    # Helper functions
├── scripts/         # Database SQL scripts
└── types/           # TypeScript type definitions
```

## Available Scripts

- `pnpm dev` - Start development server
- `pnpm build` - Build for production
- `pnpm start` - Start production server
- `pnpm lint` - Run ESLint

## Database Schema

### Main Tables

- **cars**: User vehicles with make, model, year, VIN, and mileage
- **maintenance_records**: Service records with dates, mileage, and notes
- **collections**: Maintenance task categories
- **maintenance_items**: Task templates within collections
- **user_preferences**: Active car selection and user settings

All tables are protected with Row Level Security (RLS) to ensure users can only access their own data.

## Authentication

The app uses Supabase Auth with email/password authentication. Users must register and log in to access the application.

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Import the project in [Vercel](https://vercel.com)
3. Add your environment variables in Vercel project settings
4. Deploy

### Environment Variables for Production

Make sure to add these in your Vercel project settings:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Contributing

This is a personal project, but feel free to fork and customize for your own use.

## License

MIT

## Support

For issues or questions, please open an issue in the GitHub repository.
