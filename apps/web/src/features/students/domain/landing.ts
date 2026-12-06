// #176: where a participant lands after signing in ("/alumno"): an approved member sees Mis partidas; with a request
// waiting, a clear notice; with nothing yet, "Unirme" to ask for access.
export type ParticipantLanding = "games" | "pending" | "join";
export function participantLanding({ member, pending }: { member: boolean; pending: boolean }): ParticipantLanding {
  return member ? "games" : pending ? "pending" : "join";
}
// The app sends no e-mail (#104): the notice says where the answer shows up instead of promising a message.
export const pendingRequestNotice = "Tu pedido está pendiente. Cuando lo aprueben, vas a ver tus partidas acá.";
