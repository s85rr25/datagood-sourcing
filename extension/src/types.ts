// Mirrors the shapes returned by web/app/api/*.

export type Capture = {
  url: string;
  name: string;
  headline?: string;
  location?: string;
  experience?: string[];
  text?: string;
};

export type Duplicate = { status: "contacted" | "possible" | "new"; reasons: string[] };

export type CompanyInfo = { name: string; domain: string; format: string; formatStatus: string; setBy: string } | null;

export type ParseResponse = {
  person: {
    name: string;
    firstName: string;
    position: string;
    company: string;
    location: string;
    linkedinUrl: string;
    emailOnProfile: string;
    source: "experience" | "headline" | "none";
  };
  nameParts: { first: string; last: string } | null;
  nameProblem: string | null;
  duplicate: Duplicate;
  company: CompanyInfo;
  email: { address: string; source: string; reason?: string };
  week: { added: number };
};

export type Me = {
  user: { email: string; name: string; role: string };
  sheetConnected: boolean;
  gaps?: string[];
  week?: { added: number; sent: number };
  goals?: { weekly: number };
};

export type Settings = { serverUrl: string; apiToken: string; autoRead: boolean };
