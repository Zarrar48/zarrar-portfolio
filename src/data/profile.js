export const links = {
  email: 'zarrar768@gmail.com',
  phone: '+92 325 092 0503',
  resume: '/Muhammad-Zarrar-Shabbir-Resume.pdf',
  platforms: [
    { name: 'LinkedIn', icon: 'linkedin', note: 'Experience and projects', url: 'https://www.linkedin.com/in/muhammad-zarrar-s-2665b4284/' },
    { name: 'GitHub', icon: 'github', note: 'Public code', url: 'https://github.com/Zarrar48' },
    { name: 'Contra', note: 'Freelance profile', url: 'https://contra.com/muhammad_zarrar_shabbir_b5vw9cj2' },
    { name: 'Upwork', icon: 'upwork', note: 'Freelance profile', url: 'https://www.upwork.com/freelancers/~01dcacab9a2a00c880' },
  ],
}

export const skills = [
  { name: 'Interface', colour: '#2f6bf2', text: 'What people see and use.', tools: [['React', 'react'], ['Next.js', 'nextdotjs'], ['TypeScript', 'typescript'], ['Blazor', 'blazor'], ['Tailwind CSS', 'tailwindcss']] },
  { name: 'Mobile', colour: '#7a4df0', text: 'Android, iOS and desktop builds.', tools: [['React Native', 'react'], ['Expo', 'expo'], ['Flutter', 'flutter']] },
  { name: 'API and live features', colour: '#24468f', text: 'Rules, sign-in, calls and chat.', tools: [['C#', 'csharp'], ['ASP.NET Core', 'dotnet'], ['Entity Framework Core'], ['SignalR'], ['WebRTC', 'webrtc'], ['Python', 'python'], ['FastAPI', 'fastapi']] },
  { name: 'Payments and bank data', colour: '#e04a34', text: 'Billing, webhooks and sync.', tools: [['Stripe', 'stripe'], ['Plaid']] },
  { name: 'Data', colour: '#12a08c', text: 'Schemas, queries and migrations.', tools: [['SQL Server', 'microsoftsqlserver'], ['PostgreSQL', 'postgresql'], ['MySQL', 'mysql'], ['Oracle', 'oracle']] },
  { name: 'Hosting and delivery', colour: '#ee8420', text: 'Servers, storage and releases.', tools: [['Windows Server', 'windows'], ['Linux', 'linux'], ['Docker', 'docker'], ['AWS', 'amazonaws'], ['Amazon S3', 'amazons3'], ['Cloudflare', 'cloudflare'], ['Git', 'git'], ['Bitbucket', 'bitbucket'], ['Jira', 'jira']] },
]

export const jobs = [
  {
    colour: '#6fd0ff',
    role: 'Team Lead and Full-Stack Developer',
    company: 'Fusion Trail Solutions',
    dates: 'December 2024 to present',
    points: [
      'Lead the development team, and review and merge pull requests across API, web and mobile projects.',
      'Built one-to-one and group calls with audio, video and screen sharing for a software product, using WebRTC and SignalR. Also extended its Stripe subscription billing, resolved chat lag and added Amazon S3 file storage.',
      'Integrated Plaid bank transactions into a dental billing platform, including webhooks, sync history, sorting and filtering.',
      'Worked on the mobile and desktop app of a driving-theory learning platform, and built and tested a migration tool covering 29 tables and 9 million rows.',
      'Host and deliver on Windows and Linux servers, AWS and Cloudflare, with Bitbucket and Jira.',
    ],
  },
  {
    colour: '#7ff0d0',
    role: 'Full-Stack Developer',
    company: 'Xinfo Tech',
    dates: 'January 2023 to December 2025',
    points: [
      'Developed and maintained web applications with C#, ASP.NET and React.',
      'Took expense and income management systems through design, development, testing and deployment.',
      'Designed SQL Server and Oracle schemas, and optimized queries and stored procedures.',
    ],
  },
  {
    colour: '#b9a8ff',
    role: 'Backend Developer',
    company: 'Freelance',
    dates: 'February 2022 to May 2024',
    points: ['Designed REST APIs, optimized database queries and added Redis caching.'],
  },
  {
    colour: '#ffb08a',
    role: 'React Native Developer',
    company: 'BUH Tech',
    dates: 'January to March 2024',
    points: ['Built cross-platform apps with Redux and Stripe payments.'],
  },
]
