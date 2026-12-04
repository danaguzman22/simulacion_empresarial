// Dark neutral theme (approved with the pilot front): every screen except the dashboard, which keeps its photo.
// Contrast (WCAG): text #E6EDF3 on #202B38 12.1:1; secondary #9FB0C2 on #202B38 6.5:1; button text #0B1620 on
// #38BDF8 8.5:1; accent #38BDF8 on #202B38 6.7:1; status tags 7.8 to 8.9:1.
export const dark = {
  page: "bg-[linear-gradient(180deg,#121A24_0%,#1A2430_100%)] text-[#E6EDF3]",
  bar: "border-[#2F3D4C] bg-[#121A24]/95",
  card: "rounded-2xl border border-[#2F3D4C] bg-[#202B38]",
  muted: "text-[#9FB0C2]",
  soft: "text-[#C2CDD8]",
  primary: "bg-[#38BDF8] text-[#0B1620] hover:bg-[#7DD3FC]",
  secondary: "border-2 border-[#38BDF8] text-[#7DD3FC] hover:bg-[#38BDF8]/10",
  quiet: "bg-[#2A3441] text-[#C2CDD8]",
  tabActive: "bg-[#38BDF8] text-[#0B1620]",
  tabIdle: "text-[#9FB0C2] hover:bg-[#263344] hover:text-[#E6EDF3]",
  focus: "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7DD3FC]",
  status: {
    active: "bg-[#153328] text-[#6EE7A8] ring-1 ring-[#1F6B49]",
    draft: "bg-[#3A2A17] text-[#FDBA74] ring-1 ring-[#7A4A16]",
    completed: "bg-[#2A3441] text-[#C2CDD8] ring-1 ring-[#3A4756]",
  },
} as const;
