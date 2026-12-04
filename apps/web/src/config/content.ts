// apps/web/src/config/content.ts
/**
 * Built-in website text. This is what visitors see until the ICT Manager edits it
 * under Website content in the dashboard. Anything saved there replaces these values.
 */
export type CoreValue = { title: string; text: string };
export type AboutContent = {
  mission: string;
  vision: string;
  /** The overall objective, shown above the specific objectives. */
  overall: string;
  objectives: string[];
  values: CoreValue[];
  /** Programme areas and activities (title + what we do). */
  activities: CoreValue[];
};

export type ImpactExample = { amount: number; label: string };
export type DonateContent = {
  paybill: string;
  account: string;
  accountName: string;
  bank: string;
  headline: string;
  note: string;
  impact: ImpactExample[];
};

export const defaultAbout: AboutContent = {
  // Taken from the CBO Constitution (Vision, Mission, Overall Objective, Article 2, Core Values, Appendix A).
  mission:
    "To mobilize, educate and empower the Mosoriot community to conserve and restore the environment, take climate action, promote sustainable livelihoods, and improve environmental and community health through inclusive and locally driven initiatives.",
  vision: "A green, healthy, resilient, empowered and environmentally sustainable Mosoriot community.",
  overall:
    "To promote environmental conservation, climate resilience, sustainable livelihoods and healthy communities through community participation, education, advocacy, skills development and practical environmental projects.",
  objectives: [
    "To conserve, protect and restore the environment and take climate action.",
    "To promote permaculture, climate-smart agriculture and other sustainable livelihoods.",
    "To promote environmental and community health and the prevention of drug and substance abuse.",
  ],
  values: [
    { title: "Environmental stewardship", text: "We care for creation and protect it for the next generation." },
    { title: "Integrity and accountability", text: "We are honest, and we answer for our actions and our use of resources." },
    { title: "Community participation and ownership", text: "The people of Mosoriot take part in, and own, what we do." },
    { title: "Sustainability", text: "We choose work that lasts and keeps giving long after the day." },
    { title: "Inclusiveness and equality", text: "Everyone is welcome to take part, whatever their age, gender or background." },
    { title: "Transparency", text: "We are open with our members and supporters about our work and our finances." },
    { title: "Respect for human dignity", text: "We treat every member, beneficiary and partner with respect." },
    { title: "Teamwork and partnership", text: "We achieve more together with members, schools, churches, government and partners." },
    { title: "Innovation and learning", text: "We keep learning and try new ideas that work for our community." },
    { title: "Service to the community", text: "We exist to serve Mosoriot and its people." },
  ],
  activities: [
    {
      title: "Environmental conservation",
      text: "Tree nurseries and planting, forest restoration, wetland and river protection, biodiversity, clean-ups and waste management.",
    },
    {
      title: "Permaculture and climate-smart agriculture",
      text: "Multi-storey and vertical gardens, kitchen gardens, food forests, agroforestry, composting, mulching, rainwater harvesting, water-efficient irrigation, soil restoration, natural pest management, indigenous and climate-resilient crops, and integrated crop-livestock systems, in participating schools, churches and households.",
    },
    {
      title: "Sustainable livelihoods",
      text: "Beekeeping, poultry, green enterprises, value addition and entrepreneurship.",
    },
    {
      title: "Environmental and community health",
      text: "Sanitation, hygiene, pollution prevention, WASH awareness and outreach, and awareness on communicable diseases including HIV and AIDS.",
    },
    {
      title: "Education and youth empowerment",
      text: "School environmental clubs, green skills, mentorship, leadership, and drug and substance-abuse prevention.",
    },
    {
      title: "Advocacy, partnerships and research",
      text: "Community advocacy, partnerships, research, monitoring and documentation.",
    },
  ],
};

export const defaultDonate: DonateContent = {
  // Same details as the official payment poster. Change them in the dashboard, not here.
  paybill: "522522",
  account: "8148292",
  accountName: "Mosoriot Environmental CBO",
  bank: "KCB Bank",
  headline: "Plant a future in Mosoriot",
  note: "Every contribution, big or small, goes to tree planting, clean-ups and environmental education in our community.",
  impact: [
    { amount: 500, label: "Grows and plants a small group of tree seedlings" },
    { amount: 1000, label: "Equips volunteers with gloves and bags for a community clean-up" },
    { amount: 2500, label: "Supports an environmental lesson for a school class" },
    { amount: 5000, label: "Helps restore a section of riverbank with trees and grass" },
  ],
};
