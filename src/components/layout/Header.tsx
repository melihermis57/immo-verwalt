interface HeaderProps {
  title: string;
}

export function Header({ title }: HeaderProps) {
  return (
    <header className="sticky top-0 z-10 flex h-[56px] items-center bg-white px-4 shadow-sm">
      <h1 className="text-xl font-bold text-foreground">{title}</h1>
    </header>
  );
}
