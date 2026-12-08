export type Profile = "chefe" | "enfermeiro";

export interface AppUser {
  name: string;
  role: string;
  coren: string;
  profile: Profile;
  uf?: string;
  email?: string;
  ward?: string;
}
