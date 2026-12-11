export type AuthenticatedUser = {
  userId: string;
  role: "USER" | "ADMIN";
};
