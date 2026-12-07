export const siteConfig = {
  // The live origin, with no trailing slash. abishekbose.in is the primary
  // domain in Vercel (www redirects to it). Metadata, the sitemap and robots.txt
  // all build their absolute URLs from this, so change it here only.
  siteUrl: "https://abishekbose.in",
  name: "Abhishek",
  fullName: "ABHISHEK BOSE",
  heroName: "Abhishek",
  title: "Full Stack Developer",
  // The hero's one-line offer to clients: what gets built, and for whom.
  tagline:
    "I build websites and CRMs for businesses. Design, code and launch, all done by me.",
  // Shown as plain text beside the title in the hero. Update it as bookings
  // change; set it to "" to hide it while fully booked.
  availability: "Taking new projects from Jan 2027",
  // A Cal.com / Calendly link. While empty, the hero's "[Book a call]" opens the
  // contact form with "Call me back" ticked instead.
  bookingUrl: "",
  resumeUrl: "/files/Abishek_Bose_Full_Stack_Developer.pdf",
  email: "abishekbose1355@gmail.com",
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
    title: "Strategic Development",
    description:
      "Align technical decisions with business objectives to deliver maximum impact.",
  },
  {
    number: "02",
    title: "Scalable Architecture",
    description:
      "Design systems that grow with your success and handle increasing demands.",
  },
  {
    number: "03",
    title: "Quality Assurance",
    description:
      "Deliver code that works reliably, performs efficiently, and stands the test of time.",
  },
  {
    number: "04",
    title: "Reliable Delivery",
    description:
      "Establish standards that ensure maintainable, scalable, and production-ready code.",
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
    title: "Bizotic One",
    description:
      "A practice-management SaaS for CA, CS, CMA and tax firms: GST filings, invoicing, client CRM, tasks and team management in one workspace.",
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
    title: "Demo & Co. Advocates",
    description:
      "Designed and developed a professional law firm website with multi-jurisdiction support across Kolkata and Delhi, practice area pages, and team profiles.",
    url: null,
    // A screen recording of the site, shown in place of a screenshot.
    video: "/videos/demo-and-co.mp4",
    poster: "/images/projects/demo-and-co.webp",
  },
  {
    title: "Oxford Stone Clinic",
    description:
      "Created a healthcare platform for Dr. Demo Bose's urology practice, featuring appointment booking, robotic surgery information, and patient resources.",
    url: null,
    video: "/videos/oxford-stone-clinic.mp4",
    poster: "/images/projects/oxford-stone-clinic.webp",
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

// Newest role first. Shown on the About Me page; every project here was built solo.
export const experience = [
  {
    role: "Full Stack Developer",
    company: "Bizotic Technologies",
    companyUrl: "https://www.bizotictech.com/",
    period: "Feb 2026 – Present",
    description:
      "I design, build and ship the company's client websites and in-house CRMs on my own, from the first screen to deployment.",
    projects: [
      {
        name: "Enterprise CRM System",
        detail:
          "A role-based CRM, still in progress: 19 database models, 37 API routes, 29 pages and 4 dashboards (Admin, BDM, Leader, Member). It covers tasks, teams, billing, file uploads, real-time notifications, revenue analytics and CSV/PDF export.",
        tech: ["Next.js 16", "React 19", "Prisma 7", "Tailwind CSS 4", "JWT Auth", "Recharts", "Cloudinary", "Nodemailer"],
        url: null,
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
        name: "Bizotic One",
        detail:
          "A practice-management app for CA, CS, CMA and tax firms. GST filings, invoicing, client CRM, tasks and team management live in one workspace.",
        tech: ["Next.js", "React", "Tailwind CSS", "Vercel"],
        url: "https://www.bizoticone.in/",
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
    // Runs to Oct 2026 because QBox Sciences was a side project alongside Bizotic.
    period: "Sep 2024 – Oct 2026",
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
        name: "Inkosathi",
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

export const marqueeText =
  "GREAT PRODUCTS ARE MADE WHEN STRATEGY + PRECISION WORKS TOGETHER";
