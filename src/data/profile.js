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
  { name: 'Interface', piece: 'crown', colour: '#6fb4ff', text: 'What people see and use.', tools: [['React', 'react'], ['Next.js', 'nextdotjs'], ['TypeScript', 'typescript'], ['Blazor', 'blazor'], ['Tailwind CSS', 'tailwindcss'], ['Shopify and Liquid', 'shop']] },
  { name: 'Mobile', piece: 'gauntlet', colour: '#c08bff', text: 'Android, iOS and desktop builds.', tools: [['React Native', 'react'], ['Expo', 'expo'], ['Flutter', 'flutter']] },
  { name: 'API and live features', piece: 'breastplate', colour: '#6fe3bd', text: 'Rules, sign-in, calls and chat.', tools: [['C#', 'csharp'], ['ASP.NET Core', 'dotnet'], ['Entity Framework Core'], ['SignalR'], ['WebRTC', 'webrtc'], ['Python', 'python'], ['FastAPI', 'fastapi']] },
  { name: 'Payments and bank data', piece: 'belt', colour: '#ff7a62', text: 'Billing, webhooks and sync.', tools: [['Stripe', 'stripe'], ['Plaid']] },
  { name: 'Data', piece: 'greaves', colour: '#ffc36b', text: 'Schemas, queries and migrations.', tools: [['SQL Server', 'microsoftsqlserver'], ['PostgreSQL', 'postgresql'], ['MySQL', 'mysql'], ['Oracle', 'oracle']] },
  { name: 'Hosting and delivery', piece: 'cloak', colour: '#9fd1c4', text: 'Servers, storage and releases.', tools: [['Windows Server', 'windows'], ['Linux', 'linux'], ['Docker', 'docker'], ['AWS', 'amazonaws'], ['Amazon S3', 'amazons3'], ['Cloudflare', 'cloudflare'], ['Git', 'git'], ['Bitbucket', 'bitbucket'], ['Jira', 'jira']] },
]

// What Zarrar can be hired for. proof links to a project (its id) or to the experience.
export const services = [
  {
    name: 'Web apps and SaaS', mark: 'cairn',
    text: 'One product from the database to the interface, so nothing falls between two people.',
    points: ['Database, API and web interface', 'Sign-in, roles, permissions and audit logs', 'Reports with Excel and PDF export', 'Offline use, with a sync when the connection returns', 'Shopify themes the owner can edit without code'],
    proof: [['loralaiops', 'LoralaiOps runs orders, stock and delivery'], ['campus-connect', 'Campus Connect has roles an admin can edit'], ['request-stop', 'Request Stop is a store on a theme I wrote']],
  },
  {
    name: 'APIs and integrations', mark: 'chain',
    text: 'Clean APIs in .NET or Python, and the outside services your product depends on.',
    points: ['REST APIs with ASP.NET Core or FastAPI', 'Stripe payments and subscription billing', 'Plaid bank transactions with webhooks and sync history', 'File storage on Amazon S3 or Cloudflare R2'],
    proof: [['nafaflow', 'NafaFlow has 59 API operations'], ['privacyguard', 'PrivacyGuard detects and locks personal data'], ['experience', 'Plaid for a dental billing platform']],
  },
  {
    name: 'Real-time features', mark: 'bolt',
    text: 'Screens that change the moment something happens.',
    points: ['One-to-one and group calls with audio, video and screen sharing', 'Live chat and notifications', 'Shared drawing, scores and rooms', 'Built on SignalR and WebRTC'],
    proof: [['inkrush', 'InkRush keeps up to 20 players in step'], ['experience', 'Calls for a software product']],
  },
  {
    name: 'Mobile apps', mark: 'tablet',
    text: 'Android and cross-platform apps that share their logic with the web.',
    points: ['React Native, Expo and Flutter', 'One codebase for phone and web', 'One app with a home for every kind of user', 'Stripe payments inside the app'],
    proof: [['kaamlo-android', 'Kaamlo Android is three apps in one'], ['kaamlo-web', 'Kaamlo Web runs on the same code']],
  },
  {
    name: 'Fixing and extending', mark: 'hammer',
    text: 'You already have a .NET or React product. It needs to be faster, safer or bigger.',
    points: ['Slow queries and stored procedures', 'Data migrations, checked and tested', 'Chat lag, billing gaps and broken flows', 'New features in code somebody else wrote'],
    proof: [['experience', 'A tested migration of 29 tables and 9 million rows'], ['experience', 'Chat lag solved in a software product']],
  },
  {
    name: 'Hosting and delivery', mark: 'ship',
    text: 'It runs on a real server, and the next release is not a drama.',
    points: ['Windows and Linux servers', 'AWS, Amazon S3 and Cloudflare', 'Code and deployments through Bitbucket', 'Work planned and tracked in Jira'],
    proof: [['fusion-trail', 'The Fusion Trail website is live'], ['inkrush', 'InkRush is live to play']],
  },
]

// Where each skill was used. Skills without an entry only show their group.
export const used = {
  React: ['InkRush, NafaFlow, Campus Connect and PrivacyGuard are built with it.', ['inkrush', 'nafaflow', 'campus-connect', 'privacyguard']],
  'Next.js': ['The Fusion Trail Solutions website runs on it.', ['fusion-trail']],
  TypeScript: ['Used in both Kaamlo apps, InkRush, PrivacyGuard and the Fusion Trail website.', ['kaamlo-web', 'inkrush', 'privacyguard', 'fusion-trail']],
  Blazor: ['LoralaiOps is a Blazor WebAssembly app that also works offline.', ['loralaiops']],
  'Tailwind CSS': ['Styles Campus Connect and PrivacyGuard in light and dark themes.', ['campus-connect', 'privacyguard']],
  'Shopify and Liquid': ['Request Stop runs on a theme written from scratch, with sections the owner can edit.', ['request-stop']],
  Python: ['The detection and the ciphers of PrivacyGuard are written in it.', ['privacyguard']],
  FastAPI: ['Runs the API of PrivacyGuard, on the computer of the person who uses it.', ['privacyguard']],
  Docker: ['PrivacyGuard starts as a whole with one command.', ['privacyguard']],
  'React Native': ['The interfaces of both Kaamlo apps share one React Native codebase. Also used at BUH Tech.', ['kaamlo-android', 'kaamlo-web', 'experience-4']],
  Expo: ['Builds the interface of Kaamlo Android.', ['kaamlo-android']],
  'C#': ['The language behind LoralaiOps, InkRush, NafaFlow and Campus Connect.', ['loralaiops', 'inkrush', 'nafaflow']],
  'ASP.NET Core': ['Runs the APIs of LoralaiOps, InkRush, NafaFlow and Campus Connect.', ['loralaiops', 'inkrush', 'nafaflow']],
  SignalR: ['Keeps InkRush, NafaFlow and Campus Connect live, and carries calls and chat.', ['inkrush', 'nafaflow', 'campus-connect']],
  WebRTC: ['One-to-one and group calls with audio, video and screen sharing.', ['experience']],
  Stripe: ['Subscription billing for a software product, and in-app payments at BUH Tech.', ['experience', 'experience-4']],
  Plaid: ['Bank transactions for a dental billing platform, with webhooks and sync history.', ['experience']],
  'SQL Server': ['Holds the data of LoralaiOps, InkRush, NafaFlow and Campus Connect.', ['loralaiops', 'nafaflow', 'campus-connect']],
  Oracle: ['Schemas and queries at Xinfo Tech.', ['experience-2']],
  'Windows Server': ['One of the two kinds of server Zarrar hosts on.', ['experience']],
  Linux: ['One of the two kinds of server Zarrar hosts on.', ['experience']],
  AWS: ['Hosting and storage for client work.', ['experience']],
  'Amazon S3': ['File storage added to a software product.', ['experience']],
  Cloudflare: ['R2 can store the files of Campus Connect.', ['campus-connect']],
  Bitbucket: ['Code and deployments at Fusion Trail Solutions.', ['experience']],
  Jira: ['Plans and tracks the work at Fusion Trail Solutions.', ['experience']],
}

// short: seen from the bridge. rite: what stands in the station of this job.
export const jobs = [
  {
    tint: '#ffa04d',
    short: 'I lead the team, review what goes into the product, and still write a good part of it myself.',
    rite: { name: 'Five fires, one hearth', text: 'Every fire is a part of the work. What passes review runs down into the hearth.', ask: 'a fire to merge it.' },
    role: 'Team Lead and Full-Stack Developer',
    company: 'Fusion Trail Solutions',
    dates: 'December 2024 to present',
    points: [
      'Lead the development team, and review and merge the pull requests for API, web and mobile.',
      'Built group calls with video and screen sharing for a software product, extended its billing, fixed chat lag and added file storage.',
      'Brought Plaid bank transactions into a dental billing platform, with webhooks, sync history and filters.',
      'Worked on the mobile and desktop app of a driving-theory platform, and built and tested a migration tool for 29 tables and 9 million rows.',
      'Host and deliver on Windows and Linux servers, AWS and Cloudflare.',
    ],
    tools: ['.NET', 'React', 'WebRTC', 'SignalR', 'Stripe', 'Plaid', 'Amazon S3', 'Bitbucket', 'Jira'],
    seen: [['fusion-trail', 'Our company website, live'], ['inkrush', 'Live rooms with SignalR, hosted on our domain']],
  },
  {
    tint: '#6fe3bd',
    short: 'Business systems that count money, from the first table to the day they go live.',
    rite: { name: 'Every coin is counted', text: 'Income on one side, expenses on the other. The scale shows what is left.', ask: 'a pan or a chest to add gold or a weight.' },
    role: 'Full-Stack Developer',
    company: 'Xinfo Tech',
    dates: 'January 2023 to December 2025',
    points: [
      'Developed and maintained web applications with C#, ASP.NET and React.',
      'Took expense and income management systems through design, development, testing and deployment.',
      'Designed SQL Server and Oracle schemas.',
      'Optimized queries and stored procedures.',
    ],
    tools: ['C#', 'ASP.NET', 'React', 'SQL Server', 'Oracle'],
    seen: [['loralaiops', 'A stock ledger in SQL Server, with twelve reports'], ['campus-connect', 'React on ASP.NET Core, with editable roles']],
  },
  {
    tint: '#8fd3ff',
    short: 'The part nobody sees: routes, rules and queries that answer in time.',
    rite: { name: 'The well of memory', text: 'What a stone still remembers is answered at once. The rest has to go down to the database first.', ask: 'a stone to make it forget, or the well to send more.' },
    role: 'Backend Developer',
    company: 'Freelance',
    dates: 'February 2022 to May 2024',
    points: [
      'Designed REST APIs: the routes, the data behind them and the rules in between.',
      'Tracked down slow database queries and optimized them.',
      'Added Redis caching, so repeated requests are answered without asking the database again.',
    ],
    tools: ['REST APIs', 'SQL', 'Query tuning', 'Redis'],
    seen: [['nafaflow', '59 API operations behind one booking system'], ['loralaiops', 'An API that reserves stock and keeps an audit log']],
  },
  {
    tint: '#d9b3ff',
    short: 'Apps for Android and iPhone that grow from the same code.',
    rite: { name: 'One pattern, two looms', text: 'One shuttle weaves the same screen for both phones at the same time.', ask: 'a loom to weave the next screen.' },
    role: 'React Native Developer',
    company: 'BUH Tech',
    dates: 'January to March 2024',
    points: [
      'Built cross-platform mobile apps with React Native, each from one codebase.',
      'Managed what the apps remember and share between screens with Redux.',
      'Added Stripe, so people can pay inside the app.',
    ],
    tools: ['React Native', 'Redux', 'Stripe'],
    seen: [['kaamlo-android', 'Three React Native apps in one'], ['kaamlo-web', 'The same code, running on the web']],
  },
]
