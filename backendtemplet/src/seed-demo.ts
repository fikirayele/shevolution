import "dotenv/config";
import mongoose from "mongoose";
import { CoffeeTalkEvent } from "./models/Activity.js";
import { Campaign } from "./models/Campaign.js";
import { ProtectedCenter, ServiceListing } from "./models/ProtectedCenter.js";
import { Resource } from "./models/Resource.js";
import { User } from "./models/User.js";

const resources = [
  {
    kind: "course",
    title: "Healthy relationships and boundaries",
    topic: "Healthy relationships",
    description: "Explore respect, personal boundaries, and ways to communicate your needs.",
    content: {
      body: [
        { title: "Respect and choice", text: "Healthy relationships make room for each person to have choices, friendships, privacy, and opinions. Respect includes listening when someone says what feels comfortable to them." },
        { title: "Boundaries can change", text: "A boundary is a limit someone sets for themselves. People can change their boundaries over time. A respectful response is to listen, ask what would help, and accept their answer." },
        { title: "When you want support", text: "If you feel unsure or unsafe, consider speaking with someone you trust or contacting a real, verified support service. You can choose what to share and when." },
      ],
      questions: [
        { prompt: "What is a respectful response when someone sets a boundary?", options: ["Listen and accept their answer", "Keep asking until they agree", "Tell them their boundary is unreasonable"], correctIndex: 0, explanation: "Respect means listening and accepting another person's choice." },
        { prompt: "Can a person change a boundary later?", options: ["No, boundaries never change", "Yes, people can change what feels comfortable", "Only if someone else approves"], correctIndex: 1, explanation: "People can revisit their boundaries as their needs change." },
      ],
    },
  },
  {
    kind: "course",
    title: "Everyday digital safety",
    topic: "Digital wellbeing",
    description: "Practical steps for protecting privacy and making safer choices online.",
    content: {
      body: [
        { title: "Review account access", text: "Use a passcode that is hard to guess, review which devices are signed in, and turn on extra sign-in protection when it is safe and practical for you." },
        { title: "Think before sharing", text: "Before sharing a photo, location, or personal detail, consider who can see it and whether you would feel comfortable with it being copied." },
        { title: "Use a safer device if needed", text: "If you think someone may monitor your device, use a device you trust to look for support. Changing settings can sometimes be noticed, so choose what feels safest for your situation." },
      ],
    },
  },
  {
    kind: "course",
    title: "Supporting someone with care",
    topic: "Community support",
    description: "Learn ways to listen without pressure and help someone explore their options.",
    content: {
      body: [
        { title: "Listen without judgement", text: "Give the person time to speak. You can say that you believe them, that what happened is not their fault, and that they can decide what happens next." },
        { title: "Ask what would help", text: "Avoid making decisions for them. Ask whether they want you to listen, help find information, or accompany them to a service." },
        { title: "Respect privacy", text: "Do not share their story with others without their permission, except where immediate safety or legal duties require action." },
      ],
    },
  },
  {
    kind: "course",
    title: "Girls' ideas, leadership and digital confidence",
    topic: "Equality and digital learning",
    description: "A short video lesson celebrating girls' creativity, education, and leadership in Ethiopia.",
    content: {
      video: {
        title: "Day of the Girl 2025: Celebrating Innovation and Leadership",
        provider: "UNFPA Ethiopia",
        embedUrl: "https://www.youtube-nocookie.com/embed/JpuIW2Vg4kA",
        sourceUrl: "https://ethiopia.unfpa.org/en/video/day-girl-2025-celebrating-innovation-and-leadership",
        summary: "UNFPA Ethiopia highlights girls' ideas and inventions shared during the International Day of the Girl celebration. The lesson invites learners to reflect on how access to education and digital opportunities can support girls' leadership.",
      },
      body: [
        { title: "Before you watch", text: "Think about a time when a young person had an idea that improved something for others. What helped them share it?" },
        { title: "Reflect after watching", text: "What can families, schools, and communities do to make learning and technology more accessible to girls?" },
      ],
    },
  },
  {
    kind: "story",
    title: "A conversation at her own pace",
    topic: "Boundaries",
    description: "A fictional learning story about listening, choice, and respectful support.",
    content: { body: "Mimi was unsure whether she wanted advice or simply someone to listen. Her friend asked what would feel helpful and let Mimi choose. They talked about a trusted person Mimi could contact if she wanted more support. Mimi decided what to do next, at her own pace." },
  },
  {
    kind: "story",
    title: "Choosing a safer online step",
    topic: "Digital wellbeing",
    description: "A fictional learning story about thinking through digital privacy options.",
    content: { body: "When Hana felt uneasy about who could see her location, she used a device she trusted to learn about privacy settings. She took time to consider what changes might be noticed and asked a trusted person to sit with her while she explored options. Hana chose the step that felt safest for her." },
  },
  {
    kind: "scenario",
    title: "A friend asks to talk",
    topic: "Community support",
    description: "Practice responding with care while leaving decisions with the person asking for support.",
    content: {
      summary: "Support can begin with listening and offering choices without pressure.",
      steps: [
        { title: "Your friend says they feel controlled and asks you not to tell anyone. What is a helpful first response?", options: [{ label: "Listen, thank them for trusting you, and ask what they need", feedback: "Listening and asking what they need can help them feel heard." }, { label: "Immediately confront the other person", feedback: "Confrontation without the person's agreement may increase risk. Ask what support they want." }, { label: "Tell them what they must do", feedback: "They should keep control over their choices. Offer options without pressure." }] },
        { title: "They ask for help finding information. What could you offer?", options: [{ label: "Look together at a real, verified service when they feel ready", feedback: "Offering to explore verified support together keeps the decision with them." }, { label: "Send their details to several organisations", feedback: "Do not share personal details without permission." }, { label: "Promise everything will stay secret in every situation", feedback: "Be honest about any immediate safety or legal limits to confidentiality." }] },
      ],
    },
  },
  ...([
    ["Controlling behaviour", "Learn about patterns that limit another person's choices, independence, or relationships."],
    ["Threats and intimidation", "Understand warning signs and explore safer ways to seek trusted support."],
    ["Isolation", "Learn how isolation can affect wellbeing and where someone may choose to find support."],
    ["Financial control", "Recognise when someone uses money or resources to restrict another person's choices."],
    ["Online abuse", "Learn about online harassment, privacy, and safer digital practices."],
  ] as const).map(([title, description]) => ({
    kind: "knowledge" as const,
    title,
    topic: "EarlyShield",
    description,
    content: { body: description },
  })),
];

async function seedDemo() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");
  await mongoose.connect(process.env.MONGO_URI);
  const author = await User.findOne({ status: "active" }).select("_id");
  if (!author) throw new Error("Register an active user before seeding demo content");
  const now = new Date();

  for (const item of resources) {
    await Resource.updateOne(
      { kind: item.kind as "story" | "course" | "scenario" | "knowledge", title: item.title, language: "en" },
      {
        $set: {
          ...item,
          language: "en",
          createdBy: author._id,
          status: "published",
          publishedAt: now,
          isDemo: true,
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  const campaigns = [
    {
      title: "Demo: Neighbourhood conversations for respect",
      description: "Sample campaign for previewing community participation. Organise a small, inclusive conversation about respect, boundaries, and where to find reliable information. This is demo content, not an active SafeCircle event.",
      tasks: ["Share a discussion guide", "Invite a trusted community facilitator", "Collect anonymous reflections"],
    },
    {
      title: "Demo: Safer digital habits week",
      description: "Sample campaign for previewing digital wellbeing activities. Explore privacy choices together and share practical learning materials. This is demo content, not an active SafeCircle campaign.",
      tasks: ["Review a privacy checklist", "Discuss safer device use", "Share learning resources"],
    },
  ];
  for (const campaign of campaigns) {
    await Campaign.updateOne(
      { title: campaign.title },
      {
        $set: {
          ...campaign,
          startsAt: new Date(now.getTime() + 2 * 86_400_000),
          endsAt: new Date(now.getTime() + 32 * 86_400_000),
          createdBy: author._id,
          status: "published",
          isDemo: true,
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  const historicalCampaigns = [
    {
      title: "International Women's Day 2024: Investing in Progress and Equality",
      description: "UNFPA Ethiopia and UN Women jointly commemorated International Women's Day in Addis Ababa on 15 March 2024. The event focused on mobilising partners to invest in women and advance gender equality in Ethiopia.",
      startsAt: new Date("2024-03-15T09:00:00+03:00"),
      endsAt: new Date("2024-03-15T17:00:00+03:00"),
      sourceUrl: "https://ethiopia.unfpa.org/en/news/invest-women-and-accelerate-progress",
    },
    {
      title: "16 Days of Activism 2024: UNiTE to End Violence Against Women and Girls",
      description: "The 2024 UNiTE campaign in Ethiopia included a national launch in Dire Dawa and partner events in Addis Ababa and Adama. UN Women reported the national motto: 'Violence Against Women affects me as well and I won't stop speaking.'",
      startsAt: new Date("2024-11-25T09:00:00+03:00"),
      endsAt: new Date("2024-12-10T17:00:00+03:00"),
      sourceUrl: "https://africa.unwomen.org/sites/default/files/2025-01/un_women_ethiopia_newsletter_october_-_december_2024_.pdf",
    },
    {
      title: "International Day of the Girl 2025: The Girl I Am, the Change I Lead",
      description: "Ethiopia's 2025 International Day of the Girl celebration highlighted girls' education, creativity, and leadership, including student innovations presented at Seattle School in Addis Ababa.",
      startsAt: new Date("2025-10-10T09:00:00+03:00"),
      endsAt: new Date("2025-10-11T17:00:00+03:00"),
      sourceUrl: "https://ethiopia.unfpa.org/en/news/ethiopia-celebrates-international-day-girl-%E2%80%9C-girl-i-am-change-i-lead%E2%80%9D",
    },
  ];
  for (const campaign of historicalCampaigns) {
    await Campaign.updateOne(
      { title: campaign.title },
      {
        $set: {
          ...campaign,
          tasks: [],
          createdBy: author._id,
          status: "closed",
          isDemo: false,
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  const center = await ProtectedCenter.findOneAndUpdate(
    { owner: author._id },
    {
      $set: {
        name: "DEMO ONLY — fictional support organisation",
        type: "other",
        description: "This is a fictional demo record used only to preview the directory. It is not a real organisation or support provider.",
        owner: author._id,
        locations: [{ region: "Demo only", city: "Sample location", address: "No real address" }],
        languages: ["en", "am"],
        status: "approved",
        isDemo: true,
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  );
  if (!center) throw new Error("Unable to create the demo directory organisation");
  await ServiceListing.updateOne(
    { center: center._id, name: "DEMO ONLY — fictional support listing" },
    {
      $set: {
        center: center._id,
        name: "DEMO ONLY — fictional support listing",
        type: "psychosocial",
        description: "Demo data only. This is not a real or verified service. There is no provider or contact location here. Do not use this sample for support or emergencies.",
        location: { region: "Demo only", city: "Sample location", address: "No real address" },
        languages: ["en", "am"],
        hours: "Demo only — no service is available",
        status: "approved",
        isDemo: true,
      },
    },
    { upsert: true, runValidators: true },
  );

  const coffeeTalkEvents = [
    {
      title: "DEMO Coffee Talk: Respect and healthy relationships",
      topic: "A guided conversation about respect, boundaries, and supportive communities.",
      startsAt: new Date(now.getTime() + 4 * 86_400_000),
      questions: ["What does respect look like in everyday relationships?", "How can a friend offer support without pressure?"],
    },
    {
      title: "DEMO Coffee Talk: Digital safety and online respect",
      topic: "A moderated text discussion on privacy choices and safer online interactions.",
      startsAt: new Date(now.getTime() + 11 * 86_400_000),
      questions: ["What helps you feel more in control of your privacy?", "How can communities respond to online harassment safely?"],
    },
  ];
  for (const event of coffeeTalkEvents) {
    await CoffeeTalkEvent.updateOne(
      { center: center._id, title: event.title },
      {
        $set: {
          ...event,
          center: center._id,
          language: "en",
          format: "text",
          facilitator: "SafeCircle demo facilitator",
          status: "published",
          isDemo: true,
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  console.info(`Demo content seeded: ${resources.length} resources, ${campaigns.length} demo campaigns, ${historicalCampaigns.length} sourced historical campaigns, 1 explicitly fictional support listing, ${coffeeTalkEvents.length} demo Coffee Talk events.`);
}

seedDemo()
  .catch((error: unknown) => {
    console.error("Unable to seed demo content", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
