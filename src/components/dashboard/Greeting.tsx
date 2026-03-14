function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
}

export function Greeting({ firstName }: { firstName: string }) {
  return (
    <h1 className="text-[1.75rem] font-bold">
      {getGreeting()}, {firstName || "willkommen"}
    </h1>
  );
}
