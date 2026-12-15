export const CONTACT_TOPICS = [
  { id: "role", label: "Role or internship", hint: "Which role and team? Add a link to the posting if you have one." },
  { id: "project", label: "Project collaboration", hint: "What are you building, and where could I help?" },
  { id: "question", label: "Technical question", hint: "What are you stuck on? Include versions or errors if relevant." },
  { id: "hello", label: "Just saying hi", hint: "Say whatever you like." },
  { id: "other", label: "Something else", hint: "What's on your mind?" },
] as const;

export type ContactTopicId = (typeof CONTACT_TOPICS)[number]["id"];

export function getContactTopic(id: unknown) {
  return CONTACT_TOPICS.find((t) => t.id === id);
}
