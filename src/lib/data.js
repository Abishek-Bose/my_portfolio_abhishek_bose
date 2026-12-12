export const siteConfig = {
  // The live origin, with no trailing slash. abishekbose.in is the primary
  // domain in Vercel (www redirects to it). Metadata, the sitemap and robots.txt
  // all build their absolute URLs from this, so change it here only.
  siteUrl: "https://abishekbose.in",
  name: "Abishek",
  fullName: "ABISHEK BOSE",
  heroName: "Abishek",
  title: "Senior Full Stack Developer",
  // The hero's one-line offer to clients: what gets built, and for whom.
  tagline:
    "I build websites and CRMs for businesses. Design, code and launch, all done by me.",
  // Shown as plain text beside the title in the hero. Update it as bookings
  // change; set it to "" to hide it while fully booked.
  availability: "Available now",
  // A Cal.com / Calendly link. While empty, the hero's "[Book a call]" opens the
  // contact form with "Call me back" ticked instead.
  bookingUrl: "",
  resumeUrl: "/files/Abishek_Bose_Full_Stack_Developer.pdf",
  // The site's own source, public on GitHub. The Play page links each game to
  // its file under this, on the default branch.
  repoUrl: "https://github.com/Abishek-Bose/my_portfolio_abhishek_bose",
  email: "abishekbose1355@gmail.com",
  // Shown beside the contact form, as on the resume.
  location: "Kolkata, India",
  timezone: "IST (UTC+5:30)",
  // Web3Forms access key for the contact form. It is public by design: it can
  // only deliver to the inbox it was created for, so it is safe in client code.
  // Set it to "" to fall back to opening the visitor's email app.
  contactFormKey: "45e1a6e8-44af-4d51-a58f-48c0d8f0d698",
  socials: {
    linkedin: "https://www.linkedin.com/in/abishekbose5",
    github: "https://github.com/Abishek-Bose",
  },
};

export const services = [
  {
    number: "01",
    title: "Business Websites",
    description:
      "Fast, search-friendly websites that explain what you do and turn visitors into enquiries.",
  },
  {
    number: "02",
    title: "Custom CRMs",
    description:
      "Leads, bookings, staff and reports in one place, built around the way your team already works.",
  },
  {
    number: "03",
    title: "Design to Launch",
    description:
      "Layout, code, domain and hosting handled by one person, from the first sketch to the live site.",
  },
  {
    number: "04",
    title: "Care After Launch",
    description:
      "Fixes, updates and new features once you are live, so the site keeps up as the business grows.",
  },
];

export const projects = [
  {
    title: "Utkarsh Velocity",
    description:
      "Website and customer portal for an Indian electric-scooter brand, with the full model line-up, a savings calculator and test-ride booking.",
    url: "https://www.utkarshvelocity.com/",
    image: "/images/projects/utkarsh-velocity.webp",
    imagePosition: "center",
  },
  {
    title: "Talkemo.ai",
    description:
      "A multi-tenant platform where AI voice agents make and answer phone calls in Hindi and English: a real-time call pipeline, more than 250 API endpoints, 40 screens and over 4,000 automated tests. Still in development; I am its primary developer.",
    // No link: not launched yet. The cover is a title card, not a screenshot.
    url: null,
    image: "/images/projects/talkemo.webp",
    imagePosition: "center",
    imageAlt: "Talkemo.ai title card",
  },
  {
    title: "Bizotic One",
    description:
      "A practice-management SaaS for CA, CS, CMA and tax firms: 170 screens, over 200 API routes and 69 database models, covering GST filing tracking, billing, a client CRM and team workspaces.",
    url: "https://www.bizoticone.in/",
    image: "/images/projects/bizotic-one.webp",
  },
  {
    title: "Royal City India",
    description:
      "A plot buying and selling platform for residential and commercial land, with verified listings, site-visit booking and a CRM for the sales team.",
    url: "https://www.royalcityindia.com/",
    image: "/images/projects/royal-city-india.webp",
  },
  {
    title: "369 Turf CRM",
    description:
      "Venue-management CRM for Trif Sports Academy: slot board, bookings, payments, deposits and stock, with PIN sign-in for owners, partners and staff.",
    // No link: the live app opens on a sign-in screen that lists the client's
    // staff by name. Those names are blurred in this screenshot.
    url: null,
    image: "/images/projects/369-turf.webp",
    imagePosition: "center",
  },
  {
    title: "Inkosathi Global Connect",
    description:
      "Website for a Korea-focused education and travel company: Korean-language courses, study and work consultancy, tours and Korean products.",
    url: "https://www.inkosathi.com/",
    image: "/images/projects/inkosathi.webp",
    imagePosition: "center",
  },
  {
    title: "QBox Sciences",
    description:
      "Website for a pharmaceutical company: its science-led approach, therapy areas, scientific resources, careers and events.",
    url: "https://www.qboxsciences.in/",
    image: "/images/projects/qbox-sciences.webp",
  },
  {
    title: "BlueGrid Innovations",
    description:
      "An e-commerce store for toys and kids' clothing, with search, wishlist, cart, cash on delivery and order tracking.",
    url: "https://www.bluegridinnovations.com/",
    image: "/images/projects/bluegrid-innovations.webp",
  },
  {
    title: "Sakrat Infra",
    description:
      "Website for a tech-led real-estate brokerage that onboards brokers and owners: property listings, saved properties, enquiries and property posting.",
    url: "https://www.sakratinfra.in/",
    image: "/images/projects/sakrat-infra.webp",
  },
  {
    title: "Bizotic Technologies",
    description:
      "Website and client portal for an IT services company: service showcases, pricing, portfolio and consultation booking.",
    url: "https://www.bizotictech.com/",
    image: "/images/projects/bizotic-technologies.webp",
  },
  {
    title: "Bizotic Supervision",
    description:
      "A business registration and compliance platform: startup incorporation, licences, GST and tax filing, and government registrations.",
    url: "https://www.bizoticsupervision.in/",
    image: "/images/projects/bizotic-supervision.webp",
  },
];

// Newest role first. Shown on the About Me page. Every project here was built
// solo except Talkemo.ai, whose entry says so.
export const experience = [
  {
    role: "Senior Full Stack Developer",
    company: "Bizotic Technologies",
    companyUrl: "https://www.bizotictech.com/",
    period: "2024 – 2026 (Present)",
    description:
      "I design, build and ship the company's client websites and in-house CRMs on my own, from the first screen to deployment.",
    projects: [
      {
        name: "Talkemo.ai",
        detail:
          "An AI voice-calling platform, still in development, where I am the primary developer. Voice agents make and answer calls in Hindi and English through a real-time pipeline (Twilio, speech-to-text, an LLM and text-to-speech). It has more than 250 API endpoints, 40 screens and over 4,000 automated backend tests, with campaigns, transcripts, a knowledge base, billing and a superadmin console.",
        tech: ["Next.js 16", "React 19", "TypeScript", "Python", "FastAPI", "PostgreSQL", "pgvector", "Twilio", "AWS"],
        url: null,
      },
      {
        name: "Bizotic One",
        detail:
          "Practice-management software for CA, CS, CMA and tax firms: GST filings, invoicing, client CRM, tasks and team management in one workspace. It has 170 screens, over 200 API routes and 69 database models, with separate dashboards for Admin, BDM, Leader and Member.",
        tech: ["Next.js 16", "React 19", "Prisma 7", "PostgreSQL", "Tailwind CSS 4", "AWS S3", "AWS CloudFront", "AWS SES", "JWT Auth", "Recharts"],
        url: "https://www.bizoticone.in/",
      },
      {
        name: "369 Turf CRM",
        detail:
          "A venue-management CRM for Trif Sports Academy. It has a slot board, bookings, payments, deposits and stock, with PIN sign-in for owners, partners and staff.",
        tech: ["Next.js", "React", "Tailwind CSS", "Vercel"],
        // No link, for the same reason as the 369 Turf card above.
        url: null,
      },
      {
        name: "Bizotic Supervision",
        detail:
          "A business registration and compliance platform: incorporation, licences, GST and tax filing, and government registrations.",
        tech: ["Next.js", "React", "Tailwind CSS", "Node.js"],
        url: "https://www.bizoticsupervision.in/",
      },
      {
        name: "Royal City India",
        detail:
          "A platform for buying and selling residential and commercial plots, with verified listings, site-visit booking and a CRM for the sales team.",
        tech: ["Next.js", "React", "Tailwind CSS", "Vercel"],
        url: "https://www.royalcityindia.com/",
      },
      {
        name: "Sakrat Infra",
        detail:
          "A website for a tech-led real-estate brokerage that onboards brokers and owners. It has property listings, saved properties, enquiries and property posting.",
        tech: ["Next.js", "React", "Tailwind CSS", "Vercel"],
        url: "https://www.sakratinfra.in/",
      },
      {
        name: "Utkarsh Velocity",
        detail:
          "A website and customer portal for an Indian electric-scooter brand, with the full model line-up, a savings calculator and test-ride booking.",
        tech: ["Next.js", "React", "Tailwind CSS", "Vercel"],
        url: "https://www.utkarshvelocity.com/",
      },
      {
        name: "BlueGrid Innovations",
        detail:
          "An online store for toys and kids' clothing, with search, wishlist, cart, cash on delivery and order tracking.",
        tech: ["Next.js", "React", "Vercel"],
        url: "https://www.bluegridinnovations.com/",
      },
      {
        name: "Bizotic Technologies",
        detail:
          "The company's own website and client portal: service showcases, pricing, portfolio and consultation booking.",
        tech: ["Next.js", "React", "Tailwind CSS", "Vercel"],
        url: "https://www.bizotictech.com/",
      },
    ],
  },
  {
    role: "Freelance Web Developer",
    company: "Self-Employed",
    companyUrl: null,
    // Runs to 2026 because QBox Sciences was a side project alongside Bizotic.
    period: "2023 – 2026",
    description: "Websites and web apps for my own clients, built and launched solo.",
    projects: [
      {
        name: "QBox Sciences",
        detail:
          "A website for a pharmaceutical company, covering its science-led approach, guideline-driven therapeutic portfolio, scientific portals, resources and contact.",
        tech: ["Next.js", "React", "Tailwind CSS", "Vercel"],
        url: "https://www.qboxsciences.in/",
      },
      {
        name: "Inkosathi Global Connect",
        detail:
          "A website for a Korea-focused education and travel company: Korean-language courses, study and work consultancy, tours and Korean products.",
        tech: ["Next.js", "React", "Tailwind CSS"],
        url: "https://www.inkosathi.com/",
      },
      {
        name: "Student-Teacher-Parent Management System",
        detail:
          "A management platform for schools, with role-based access, attendance tracking and reporting.",
        tech: ["React", "Python", "PostgreSQL", "AWS S3", "REST API"],
        url: null,
      },
    ],
  },
];

// The chess statement after the marquee (StatementSection): a small label,
// then the big heading's lines. The last line splits around the king piece,
// so it reads "Check [king] mate". Shown in capitals by CSS.
export const statement = {
  label: ["I build for", "businesses that", "play to win"],
  lines: ["Every move", "+ every line"],
  finale: ["Check", "mate"],
};

export const marqueeText =
  "GREAT PRODUCTS ARE MADE WHEN STRATEGY + PRECISION WORK TOGETHER";
