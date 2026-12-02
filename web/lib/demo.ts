// Demo mode: a build with no sign-in and no Google account, for showing the tool off.
// The whole app runs in the browser on sample data kept in localStorage (see web/demo/).
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";
export const DEMO_EMAIL = "sherry@demo.datagood.org";
export const DEMO_STORAGE_KEY = "dg_demo_sheet_v1";
