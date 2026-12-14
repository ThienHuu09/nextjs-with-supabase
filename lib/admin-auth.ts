const DEFAULT_ADMIN_EMAILS = [
  "nhatcuongbui123@gmail.com",
  "cuongbui2032009@gmail.com",
  "thienhuu2702@gmail.com",
  "10giakhanhtran9@gmail.com",
];

export function getAdminEmails(): string[] {
  const fromEnv = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set([...DEFAULT_ADMIN_EMAILS, ...fromEnv]));
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}
