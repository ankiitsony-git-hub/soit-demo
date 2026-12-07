export interface NewsletterArticleLink {
  title: string;
  url: string;
  source?: string;
  description?: string;
}

export interface NewsletterSectionImage {
  url: string;
  alt: string;
  caption?: string;
}

export interface NewsletterSection {
  title: string;
  description?: string;
  content?: string[];
  images?: NewsletterSectionImage[];
  links?: NewsletterArticleLink[];
  bulletPoints?: string[];
}

export interface NewsletterIssue {
  id: string;
  slug?: string;
  title: string;
  issueNumber: string;
  date: string;
  month: string;
  year: string;
  category: string;
  description: string;
  highlights: string[];
  coverImage: string;
  readTime: string;
  isLatest?: boolean;
  status?: "published" | "draft" | "archived";
  campaignEligible?: boolean;
  tags?: string[];
  sections?: NewsletterSection[];
  relatedArticleIds?: string[];
}

export const NEWSLETTER_CATEGORIES = [
  "All",
  "Campus News",
  "Student Achievements",
  "Research & Innovation",
  "Events & Activities",
  "Placements & Careers",
  "Alumni",
] as const;

export const NEWSLETTER_YEARS = ["All", "2026", "2025", "2024"] as const;

export const NEWSLETTER_MONTHS = [
  "All",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTH_INDEX_MAP: Record<string, number> = {
  january: 0,
  february: 1,
  march: 2,
  april: 3,
  may: 4,
  june: 5,
  july: 6,
  august: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11,
};

export function getIssueTimestamp(issue: Pick<NewsletterIssue, "month" | "year">): number {
  const monthKey = (issue.month || "").trim().toLowerCase();
  const monthIdx = MONTH_INDEX_MAP[monthKey] ?? 0;
  const yearNum = parseInt(issue.year, 10) || 2026;
  return new Date(yearNum, monthIdx, 1).getTime();
}

// Master catalog of default newsletter issues
// When Google Sheets is configured, published issues in the sheet take precedence
export const NEWSLETTER_ISSUES: NewsletterIssue[] = [


  
  {
    id: "soit-monthly-2026-10",
    slug: "soit-monthly-2026-10",
    title: "SoIT Monthly — October 2026",
    issueNumber: "Vol. 4 • Issue 10",
    date: "October 2026",
    month: "October",
    year: "2026",
    category: "Campus News",
    description:
      "Discover the latest happenings at the School of Information Technology, RGPV Bhopal, featuring student innovation, technical learning, campus activities, and career opportunities.",
    highlights: [
      "Student Innovation: Project ideas and creative solutions from aspiring developers",
      "Tech Learning: Hands-on learning in web development, AI, and machine learning",
      "Campus Activities: Highlights from student clubs and technical activities",
      "Career Corner: Tips for internships, resume building, and technical interviews",
      "What's Next: Upcoming workshops, hackathons, and collaborative learning opportunities",
    ],
    coverImage: "/assets/GalleryImages/la-casa.jpeg",
    readTime: "5 min read",
    isLatest: true,
    status: "published",
    campaignEligible: true,
    tags: ["Artificial Intelligence", "Campus Innovation", "Hackathons", "Tech Learning"],
    sections: [
      {
        title: "Student Innovation & Creative Engineering",
        description:
          "Aspiring developers at SoIT continue to push technological boundaries with real-world prototypes addressing societal challenges.",
        content: [
          "This semester, undergraduate student teams showcased diverse software and hardware prototypes ranging from intelligent agricultural telemetry to automated campus navigation assistants.",
          "Collaborative peer sessions in the department's computing laboratories provided cross-disciplinary feedback, helping teams refine system architectures and user experience design before national competition submissions.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/ai-odyssey.jpeg",
            alt: "Students presenting prototype solutions at AI Odyssey hackathon showcase",
            caption: "Students demonstrating project architectures during collaborative review sessions.",
          },
        ],
        bulletPoints: [
          "Over 18 student projects reviewed by departmental faculty panels",
          "Inter-disciplinary teams bridging IoT sensor networks with cloud dashboards",
          "Emphasis on test-driven development, modular services, and accessible design",
        ],
        links: [
          {
            title: "RGPV Academic Portal",
            url: "https://www.rgpv.ac.in",
            source: "Official University Portal",
            description: "Explore ongoing academic calendars and research directives.",
          },
        ],
      },
      {
        title: "Hands-on Technical Learning: AI & Full-Stack Systems",
        description:
          "Structured weekend peer bootcamps explored modern web application frameworks and machine learning deployment pipelines.",
        content: [
          "Hands-on technical modules led by student technical mentors focused on building responsive web services, version control practices, and containerized deployment fundamentals.",
          "Participants walked through live demonstrations covering REST API design, edge caching, and evaluating inference speed across lightweight neural models.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/CBLab.jpeg",
            alt: "SoIT Computing Laboratory with students engaged in coding sessions",
            caption: "Advanced computing facilities at SoIT supporting student coding laboratories.",
          },
        ],
        links: [
          {
            title: "AWS Cloud Architecture Center",
            url: "https://aws.amazon.com/architecture",
            source: "Cloud Documentation",
            description: "Reference architectures for scalable cloud applications.",
          },
        ],
      },
      {
        title: "Campus Activities & Student Club Forums",
        description:
          "Technical clubs and cultural bodies organized interactive seminars, group debates, and community coding sessions.",
        content: [
          "The Persona Club and IEEE Student Chapter hosted oratory workshops and technology debates, preparing students for multidisciplinary collaborative environments.",
          "Peer mentors conducted mock group discussions to help final-year and pre-final-year students build communication confidence ahead of industry recruitment drives.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/la-casa.jpeg",
            alt: "Students participating in La Casa De Discussion oratory forum",
            caption: "Interactive discussion forum encouraging communication clarity and critical analysis.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2026-05", "soit-monthly-2026-04"],
  },


{
  id: "soit-demo-2026-02",
  slug: "soit-demo-2026-02",
  title: "Full-Stack Development — From Code to Cloud",
  issueNumber: "Vol. 1 • Issue 2",
  date: "September 2026",
  month: "September",
  year: "2026",
  category: "Technical Learning",
  description:
    "Explore frontend development, backend APIs, database integration, version control, and deploying modern web applications.",
  highlights: [
    "Responsive interfaces with modern frontend tools",
    "Backend APIs and database fundamentals",
    "Git and GitHub collaboration workflows",
    "Deployment and production-readiness basics",
  ],
  coverImage:
    "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200",
  readTime: "6 min read",
  
  status: "published",
  campaignEligible: true,
  tags: ["Web Development", "JavaScript", "Full-Stack"],
  sections: [
    {
      title: "Creating Modern Web Applications",
      description:
        "Understand how frontend interfaces connect with backend services.",
      content: [
        "Full-stack development brings together user interfaces, application logic, APIs, and data storage to create complete web experiences.",
        "A project-based learning approach helps students practise reusable components, input validation, responsive layouts, and maintainable code.",
      ],
      images: [
        {
          url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200",
          alt: "Developer workspace with a computer and code editor",
          caption: "Developing and testing a web application.",
        },
      ],
      bulletPoints: [
        "Build responsive pages",
        "Design and test REST APIs",
        "Use Git branches and pull requests",
        "Deploy projects for public access",
      ],
      links: [
        {
          title: "MDN Web Docs",
          url: "https://developer.mozilla.org/",
          source: "Web Development Resource",
          description:
            "Learn HTML, CSS, JavaScript, and web APIs.",
        },
      ],
    },
  ],
  relatedArticleIds: ["soit-demo-2026-03"],
},


{
  id: "soit-demo-2026-03",
  slug: "soit-demo-2026-03",
  title: "Campus Connect — Clubs, Events & Collaboration",
  issueNumber: "Vol. 1 • Issue 3",
  date: "August 2026",
  month: "August",
  year: "2026",
  category: "Campus News",
  description:
    "Explore student clubs, peer learning, technical discussions, and campus events that encourage collaboration and personal growth.",
  highlights: [
    "Student club activities and community initiatives",
    "Peer-to-peer learning sessions",
    "Technical discussions and group activities",
    "Opportunities to volunteer and collaborate",
  ],
  coverImage:
    "https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=1200",
  readTime: "4 min read",
  
  status: "published",
  campaignEligible: true,
  tags: ["Campus Life", "Student Clubs", "Community"],
  sections: [
    {
      title: "Learning Beyond the Classroom",
      description:
        "Discover how student communities can support communication, teamwork, and practical learning.",
      content: [
        "Student clubs can create opportunities to exchange ideas, organize activities, and learn from peers with different interests and skills.",
        "Taking part in discussions, event planning, and collaborative projects can help students develop communication, leadership, and coordination skills.",
      ],
      images: [
        {
          url: "https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=1200",
          alt: "Students gathered for a collaborative campus activity",
          caption:
            "Building connections through shared learning experiences.",
        },
      ],
      bulletPoints: [
        "Participate in student-led initiatives",
        "Share skills and knowledge with peers",
        "Practise teamwork and event coordination",
      ],
      links: [
        {
          title: "IEEE Students",
          url: "https://students.ieee.org/",
          source: "Student Community Resource",
          description:
            "Explore student opportunities in technology and engineering.",
        },
      ],
    },
  ],
  relatedArticleIds: ["soit-demo-2026-04"],
},

{
  id: "soit-demo-2026-04",
  slug: "soit-demo-2026-04",
  title: "Career Launchpad — Skills, Internships & Placements",
  issueNumber: "Vol. 1 • Issue 4",
  date: "July 2026",
  month: "July",
  year: "2026",
  category: "Career Development",
  description:
    "Prepare for your next opportunity with practical guidance on resumes, technical interviews, internships, portfolios, and professional growth.",
  highlights: [
    "Building a clear and effective resume",
    "Preparing for programming interviews",
    "Creating a project portfolio on GitHub",
    "Finding internships and career opportunities",
  ],
  coverImage:
    "https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1200",
  readTime: "5 min read",
 
  status: "published",
  campaignEligible: true,
  tags: ["Career", "Internships", "Placements", "Resume"],
  sections: [
    {
      title: "Turning Technical Skills into Opportunities",
      description:
        "Build a strong foundation for internships, placements, and future career growth.",
      content: [
        "A strong technical profile combines programming fundamentals, problem-solving ability, practical projects, and clear communication.",
        "Students can prepare by documenting their projects, practising common interview problems, refining their resumes, and researching roles that match their skills.",
      ],
      images: [
        {
          url: "https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1200",
          alt: "Professionals collaborating in a meeting",
          caption:
            "Preparing for professional opportunities through collaboration.",
        },
      ],
      bulletPoints: [
        "Keep your resume concise and relevant",
        "Practise DSA and technical interview questions",
        "Document projects with clear GitHub READMEs",
        "Track internship applications and deadlines",
      ],
      links: [
        {
          title: "GitHub Skills",
          url: "https://skills.github.com/",
          source: "Developer Learning Resource",
          description:
            "Learn GitHub workflows through practical exercises.",
        },
      ],
    },
  ],
  relatedArticleIds: ["soit-demo-2026-01"],
},











  {
    id: "soit-monthly-2026-05",
    slug: "soit-monthly-2026-05",
    title: "SoIT Monthly — Sample Issue",
    issueNumber: "Vol. 4 • Issue 5",
    date: "May 2026",
    month: "May",
    year: "2026",
    category: "Campus News",
    description:
      "Explore highlights from AI Odyssey 2026, hands-on AWS S3 cloud hosting workshops, national hackathon preparations, and student innovations.",
    highlights: [
      "AI Odyssey 2026 flagship student hackathon highlights",
      "AWS Student Builder Group static cloud deployment lab",
      "New MoUs for student internships and industrial research",
      "Placement season round-up",
    ],
    coverImage: "/assets/GalleryImages/ai-odyssey.jpeg",
    readTime: "6 min read",
    status: "published",
    campaignEligible: true,
    tags: ["AI Odyssey", "AWS Cloud", "MoUs", "Placements"],
    sections: [
      {
        title: "Flagship Event: AI Odyssey 2026 Hackathon",
        description:
          "Over 200 participants collaborated over 36 hours to build generative AI tools and embedded analytics prototypes.",
        content: [
          "AI Odyssey 2026 brought together students from across universities to solve challenging problems in computer vision, automated document comprehension, and regional language computing.",
          "Distinguished jury members praised the students' focus on low-latency inference and real-world deployment readiness.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/ai-odyssey.jpeg",
            alt: "AI Odyssey 2026 hackathon participant teams",
            caption: "Student hackathon participants brainstorming solution architectures.",
          },
        ],
        bulletPoints: [
          "200+ active participants across 45 project teams",
          "Top honors awarded to an offline-first rural health telemetry system",
          "Mentorship provided by university alumni working at top tech firms",
        ],
      },
      {
        title: "AWS Cloud Deployment Workshop",
        description:
          "Hands-on laboratory sessions led by the AWS Student Builder Group exploring serverless static website hosting and CI/CD automation.",
        content: [
          "Students configured Amazon S3 buckets, CloudFront distributions, and route policies to deliver secure, globally distributed web assets.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/aws-static-hosting.jpeg",
            alt: "AWS Static Cloud Deployment hands-on workshop session",
            caption: "Step-by-step cloud architecture deployment laboratory.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2026-10", "soit-monthly-2026-04"],
  },
  {
    id: "soit-monthly-2026-04",
    slug: "soit-monthly-2026-04",
    title: "Innovations in Cloud Computing & DevOps",
    issueNumber: "Vol. 4 • Issue 4",
    date: "April 2026",
    month: "April",
    year: "2026",
    category: "Events & Activities",
    description:
      "A recap of cloud workshops, portfolio hosting sessions, and cloud architecture learning.",
    highlights: [
      "Student cloud portfolio project showcase",
      "Hands-on AWS S3 and CloudFront session",
      "Faculty insights into microservices curricula",
    ],
    coverImage: "/assets/GalleryImages/aws-static-hosting.jpeg",
    readTime: "5 min read",
    status: "published",
    campaignEligible: true,
    tags: ["DevOps", "Cloud Computing", "AWS S3", "Microservices"],
    sections: [
      {
        title: "Modernizing Student Portfolios with Cloud Infrastructures",
        description:
          "Engineering students deployed personal project portfolios using custom domain routing, SSL certificates, and optimized build bundles.",
        content: [
          "Departmental computer labs hosted interactive DevOps sessions where students explored continuous delivery pipelines, Git hooks, and infrastructure-as-code principles.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/aws-cloud.jpeg",
            alt: "Cloud computing seminar at SoIT auditorium",
            caption: "Cloud architecture seminar on highly available systems.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2026-05", "soit-monthly-2026-10"],
  },
  {
    id: "soit-monthly-2026-02",
    slug: "soit-monthly-2026-02",
    title: "Fostering Student Oratory & Debate",
    issueNumber: "Vol. 4 • Issue 2",
    date: "February 2026",
    month: "February",
    year: "2026",
    category: "Student Achievements",
    description:
      "A look at student oratory, communication forums, critical thinking, and interview confidence.",
    highlights: [
      "Key takeaways from group discussion rounds",
      "Soft skills masterclass by invited industry mentors",
      "Student debater recognition",
    ],
    coverImage: "/assets/GalleryImages/la-casa.jpeg",
    readTime: "4 min read",
    status: "published",
    campaignEligible: true,
    tags: ["Oratory", "Debate", "Soft Skills", "Student Achievements"],
    sections: [
      {
        title: "La Casa De Discussion: Empowering Voices",
        description:
          "The annual flagship debate initiative challenged participants with topics spanning ethical AI, technological sovereignty, and digital privacy.",
        content: [
          "Students demonstrated poise, analytical reasoning, and structured rebuttals in front of a multidisciplinary panel of judges.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/la-casa.jpeg",
            alt: "Students engaging in structured debates during La Casa forum",
            caption: "Debate participants articulating complex ethical viewpoints.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2025-12", "soit-monthly-2026-10"],
  },
  {
    id: "soit-monthly-2025-12",
    slug: "soit-monthly-2025-12",
    title: "Vichaar Sangam 2.0 & Winter Colloquium",
    issueNumber: "Vol. 3 • Issue 12",
    date: "December 2025",
    month: "December",
    year: "2025",
    category: "Events & Activities",
    description:
      "A sample recap of an inter-college gathering celebrating creative ideas, engineering talent, and academic enthusiasm.",
    highlights: [
      "Participant and university interactions",
      "Cultural and technical talent showcase",
      "Guest lectures on ethical AI and digital privacy",
    ],
    coverImage: "/images/vichaar-sangam.jpeg",
    readTime: "7 min read",
    status: "published",
    campaignEligible: true,
    tags: ["Colloquium", "Vichaar Sangam", "Ethics in AI"],
    sections: [
      {
        title: "Cross-Disciplinary Ideas at Vichaar Sangam",
        description:
          "Faculty and student delegates convened to celebrate academic research, technical innovations, and creative arts.",
        content: [
          "Interactive seminars highlighted the impact of emerging machine learning models on engineering education, open access research, and digital privacy standards.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/VichaarSangam.jpeg",
            alt: "Vichaar Sangam inaugural ceremony",
            caption: "Inaugural assembly welcoming participating collegiate delegates.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2026-02", "soit-monthly-2025-09"],
  },
  {
    id: "soit-monthly-2025-09",
    slug: "soit-monthly-2025-09",
    title: "Smart India Hackathon 2025 Campus Edition",
    issueNumber: "Vol. 3 • Issue 9",
    date: "September 2025",
    month: "September",
    year: "2025",
    category: "Research & Innovation",
    description:
      "A sample issue highlighting student teams exploring engineering solutions for connectivity and governance.",
    highlights: [
      "Team preparation and mentoring",
      "Prototype demonstrations",
      "Alumni mentoring sessions",
    ],
    coverImage: "/assets/GalleryImages/sih-25.jpeg",
    readTime: "6 min read",
    status: "published",
    campaignEligible: true,
    tags: ["SIH", "Hackathons", "Smart India", "Innovation"],
    sections: [
      {
        title: "Smart India Hackathon Internal Evaluations",
        description:
          "Over thirty multi-disciplinary student teams submitted software and hardware solutions to Ministry problem statements.",
        content: [
          "Internal scrutiny rounds evaluated problem statement alignment, architectural soundness, code maintainability, and societal impact.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/sih-25.jpeg",
            alt: "SIH 2025 student presentation teams",
            caption: "Teams presenting internal prototypes before faculty evaluators.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2026-05", "soit-monthly-2025-08"],
  },
  {
    id: "soit-monthly-2025-08",
    slug: "soit-monthly-2025-08",
    title: "Deekshaarambha 2025: Welcoming the New Batch",
    issueNumber: "Vol. 3 • Issue 8",
    date: "August 2025",
    month: "August",
    year: "2025",
    category: "Campus News",
    description:
      "A sample recap of an induction programme introducing new students to academic departments, labs, clubs, and campus life.",
    highlights: [
      "Welcome addresses",
      "Laboratory and department introductions",
      "Ice-breaking and team-building activities",
    ],
    coverImage: "/images/deeksharambh.JPG",
    readTime: "5 min read",
    status: "published",
    campaignEligible: true,
    tags: ["Orientation", "Campus Life", "Deekshaarambha"],
    sections: [
      {
        title: "Orientation Week for Incoming Engineering Cohorts",
        description:
          "Faculty heads and senior mentors guided new entrants through departmental facilities, code of conduct, and club participation.",
        content: [
          "Senior student leaders guided freshers through campus laboratories, digital libraries, and co-curricular technical clubs, setting expectations for academic excellence.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/MainBuilding.jpeg",
            alt: "RGPV Campus Main Academic Building",
            caption: "The main academic campus of SoIT RGPV Bhopal.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2025-09", "soit-monthly-2024-12"],
  },
  {
    id: "soit-monthly-2024-12",
    slug: "soit-monthly-2024-12",
    title: "Alumni Homecoming & Mentorship Connect",
    issueNumber: "Vol. 2 • Issue 12",
    date: "December 2024",
    month: "December",
    year: "2024",
    category: "Alumni",
    description:
      "A sample issue about alumni sharing career guidance with current students.",
    highlights: [
      "Career roadmaps for technology roles",
      "Guidance on competitive coding and open-source contributions",
      "Alumni mentorship opportunities",
    ],
    coverImage: "/assets/GalleryImages/alumni-meet.jpeg",
    readTime: "5 min read",
    status: "published",
    campaignEligible: true,
    tags: ["Alumni", "Mentorship", "Industry Careers"],
    sections: [
      {
        title: "Alumni Mentors Guide Next-Gen Engineers",
        description:
          "Graduates from previous batches visited campus to conduct breakout mentoring sessions and review student portfolio repos.",
        content: [
          "Alumni engineers currently working at leading technology companies shared insights into technical interview strategies, open-source portfolio development, and graduate studies.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/alumni-meet.jpeg",
            alt: "Alumni homecoming gathering",
            caption: "Alumni networking session with current engineering students.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2024-10", "soit-monthly-2024-06"],
  },
  {
    id: "soit-monthly-2024-10",
    slug: "soit-monthly-2024-10",
    title: "IEEE Day Celebrations & Technical Paper Presentations",
    issueNumber: "Vol. 2 • Issue 10",
    date: "October 2024",
    month: "October",
    year: "2024",
    category: "Research & Innovation",
    description:
      "A sample issue about student research presentations in technology and sustainable computing.",
    highlights: [
      "Talks on AI for sustainable engineering",
      "Student research paper presentations",
      "Student chapter activities",
    ],
    coverImage: "/assets/GalleryImages/IEEE-day.jpeg",
    readTime: "6 min read",
    status: "published",
    campaignEligible: true,
    tags: ["IEEE", "Research", "Technical Papers"],
    sections: [
      {
        title: "Advancing Computing with IEEE Student Chapter",
        description:
          "Commemorating IEEE Day with keynote lectures, research symposiums, and student poster presentations.",
        content: [
          "Faculty researchers and student authors presented initial findings on distributed data security, sustainable green computing, and machine learning optimizations.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/IEEE-day.jpeg",
            alt: "IEEE Day celebration at SoIT auditorium",
            caption: "Keynote presentation during IEEE Day technical colloquium.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2024-12", "soit-monthly-2024-06"],
  },
  {
    id: "soit-monthly-2024-06",
    slug: "soit-monthly-2024-06",
    title: "Annual Placement & Career Milestones",
    issueNumber: "Vol. 2 • Issue 6",
    date: "June 2024",
    month: "June",
    year: "2024",
    category: "Placements & Careers",
    description:
      "A sample issue covering recruiter visits, career preparation, and placement experiences.",
    highlights: [
      "Placement preparation overview",
      "Recruiter and career opportunity highlights",
      "Student interview experiences and preparation tips",
    ],
    coverImage: "/assets/GalleryImages/TCSDrive.jpeg",
    readTime: "4 min read",
    status: "published",
    campaignEligible: true,
    tags: ["Placements", "Recruitment", "Careers"],
    sections: [
      {
        title: "Placement Season Highlights & Industry Recruitment",
        description:
          "Departmental training and placement cells coordinated on-campus recruiter drives and aptitude preparatory series.",
        content: [
          "Students secured software engineering, analyst, and cloud associate roles across prominent technology organizations, highlighting the rigour of SoIT curricula.",
        ],
        images: [
          {
            url: "/assets/GalleryImages/TCSDrive.jpeg",
            alt: "Recruitment drive proceedings on RGPV campus",
            caption: "On-campus recruitment and interview drives.",
          },
        ],
      },
    ],
    relatedArticleIds: ["soit-monthly-2024-10", "soit-monthly-2024-12"],
  },
];

/**
 * Filter out draft issues from public catalog.
 */
function getPublishedIssues(): NewsletterIssue[] {
  return NEWSLETTER_ISSUES.filter((issue) => issue.status !== "draft");
}

/**
 * Automatically derive the latest newsletter issue.
 * 1. An issue explicitly marked `isLatest: true` takes precedence.
 * 2. If none or multiple, the one with the newest publication date is chosen.
 * 3. Falls back to the first issue in the catalog.
 */
export function getLatestNewsletterIssue(): NewsletterIssue {
  const published = getPublishedIssues();
  const explicitLatest = published.find((issue) => issue.isLatest);
  if (explicitLatest) {
    return explicitLatest;
  }
  const sorted = [...published].sort((a, b) => getIssueTimestamp(b) - getIssueTimestamp(a));
  const fallback = sorted[0] || NEWSLETTER_ISSUES[0];
  if (!fallback) {
    throw new Error("No newsletter issues available in the catalog.");
  }
  return fallback;
}

/**
 * Automatically derive the archive of past issues.
 * All published issues except the single latest issue,
 * sorted chronologically newest first.
 *
 * This ensures that when a new issue is added to `NEWSLETTER_ISSUES`
 * and becomes the latest, the previous latest issue automatically
 * remains in the catalog and appears in the archive without manual copying.
 */
export function getNewsletterArchive(): NewsletterIssue[] {
  const latest = getLatestNewsletterIssue();
  const published = getPublishedIssues();
  return published
    .filter((issue) => issue.id !== latest.id)
    .sort((a, b) => getIssueTimestamp(b) - getIssueTimestamp(a));
}

/**
 * All published issues with latest first, followed by sorted archive.
 */
export function getAllNewsletterIssues(): NewsletterIssue[] {
  const latest = getLatestNewsletterIssue();
  const archive = getNewsletterArchive();
  return [latest, ...archive];
}

/**
 * Retrieve an issue by its stable ID or slug.
 */
export function getNewsletterIssueByIdOrSlug(idOrSlug: string): NewsletterIssue | undefined {
  if (!idOrSlug) return undefined;
  const normalized = idOrSlug.trim().toLowerCase();
  return NEWSLETTER_ISSUES.find(
    (issue) =>
      issue.id.toLowerCase() === normalized ||
      (issue.slug && issue.slug.toLowerCase() === normalized)
  );
}

/**
 * Get adjacent issues (previous and next in chronological order).
 */
export function getAdjacentNewsletterIssues(idOrSlug: string): {
  prev?: NewsletterIssue;
  next?: NewsletterIssue;
} {
  const allSorted = [...getPublishedIssues()].sort(
    (a, b) => getIssueTimestamp(b) - getIssueTimestamp(a)
  );
  const currentIndex = allSorted.findIndex(
    (issue) =>
      issue.id === idOrSlug ||
      (issue.slug && issue.slug === idOrSlug)
  );

  if (currentIndex === -1) {
    return {};
  }

  // Next is more recent (lower index), prev is older (higher index)
  const next = currentIndex > 0 ? allSorted[currentIndex - 1] : undefined;
  const prev = currentIndex < allSorted.length - 1 ? allSorted[currentIndex + 1] : undefined;

  return { prev, next };
}

/**
 * Get related issues based on category or tags.
 */
export function getRelatedNewsletterIssues(
  issue: NewsletterIssue,
  limit = 3
): NewsletterIssue[] {
  const all = getPublishedIssues().filter((i) => i.id !== issue.id);

  // If explicit relatedArticleIds exist, pick those first
  if (issue.relatedArticleIds && issue.relatedArticleIds.length > 0) {
    const explicitMatches = issue.relatedArticleIds
      .map((relId) => all.find((i) => i.id === relId || i.slug === relId))
      .filter((i): i is NewsletterIssue => Boolean(i));
    if (explicitMatches.length >= limit) {
      return explicitMatches.slice(0, limit);
    }
  }

  // Otherwise score by category match and tag overlap
  const scored = all.map((other) => {
    let score = 0;
    if (other.category === issue.category) score += 3;
    if (issue.tags && other.tags) {
      for (const t of issue.tags) {
        if (other.tags.includes(t)) score += 1;
      }
    }
    return { other, score };
  });

  scored.sort((a, b) => b.score - a.score || getIssueTimestamp(b.other) - getIssueTimestamp(a.other));
  return scored.slice(0, limit).map((s) => s.other);
}

/**
 * Backward compatibility exports:
 * Existing consumers of LATEST_ISSUE, SAMPLE_NEWSLETTER_ARCHIVE,
 * and ALL_NEWSLETTER_ISSUES will dynamically reflect the catalog.
 */
export const LATEST_ISSUE: NewsletterIssue = getLatestNewsletterIssue();
export const SAMPLE_NEWSLETTER_ARCHIVE: NewsletterIssue[] = getNewsletterArchive();
export const ALL_NEWSLETTER_ISSUES: NewsletterIssue[] = getAllNewsletterIssues();

export const NEWSLETTER_TOPICS = [
  {
    title: "Academic & Curriculum Updates",
    description:
      "New course offerings, semester schedules, examination notifications, and departmental announcements.",
    icon: "GraduationCap",
  },
  {
    title: "Student Projects & Hackathons",
    description:
      "Showcasing winning hackathon solutions, open-source repositories, and innovative student prototypes.",
    icon: "Code",
  },
  {
    title: "Research & Industry Collaborations",
    description:
      "Faculty publications, ongoing research grants, patent filings, and industry MoUs.",
    icon: "Cpu",
  },
  {
    title: "Events, Workshops & Clubs",
    description:
      "Upcoming technical workshops, Persona club activities, IEEE seminars, and coding bootcamps.",
    icon: "Calendar",
  },
  {
    title: "Placements & Internships",
    description:
      "Recruiter drives, training session schedules, interview tips, and cohort placement achievements.",
    icon: "Briefcase",
  },
  {
    title: "Alumni Spotlight & Mentorship",
    description:
      "Career journeys of alumni across global tech companies, mentorship sessions, and reunion updates.",
    icon: "Users",
  },
];
