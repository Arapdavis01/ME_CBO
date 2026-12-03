// apps/web/src/config/content.ts
/**
 * Built-in website text. This is what visitors see until the ICT Manager edits it
 * under Website content in the dashboard. Anything saved there replaces these values.
 */
export type CoreValue = { title: string; text: string };
export type AboutContent = {
  mission: string;
  vision: string;
  objectives: string[];
  values: CoreValue[];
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
  mission:
    "To unite the Mosoriot community to care for creation: planting trees, restoring ecosystems and building a zero-waste future for the next generation.",
  vision: "A green, clean and resilient Mosoriot where people and nature thrive together.",
  objectives: [
    "Plant and nurture indigenous and fruit trees with schools, farms and households to restore green cover.",
    "Protect and restore riverbanks, wetlands and degraded land so that water and soil recover.",
    "Promote zero-waste living through clean-ups, recycling, reuse and swap-shop exchanges.",
    "Educate young people and families on caring for the environment and acting on climate change.",
    "Build an open, accountable membership that works together and reports honestly on its work.",
    "Partner with schools, churches, government and other organisations to multiply our impact.",
  ],
  values: [
    { title: "Stewardship", text: "We care for creation as something we hold on trust for the next generation." },
    { title: "Integrity", text: "We are honest in our words, our records and our use of every shilling." },
    { title: "Community", text: "We work together, and the people of Mosoriot decide what matters most." },
    { title: "Inclusion", text: "Everyone is welcome to take part, whatever their age, gender or background." },
    { title: "Accountability", text: "We account to our members and supporters for what we do and what we spend." },
    { title: "Sustainability", text: "We choose work that lasts, so the trees we plant keep growing long after the day." },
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
