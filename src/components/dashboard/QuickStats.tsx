interface QuickStatsProps {
  totalRent: number;
  occupied: number;
  totalUnits: number;
  propertyCount: number;
}

export function QuickStats({
  totalRent,
  occupied,
  totalUnits,
  propertyCount,
}: QuickStatsProps) {
  return (
    <div className="flex overflow-hidden rounded-xl border-[1.5px] border-border bg-card">
      <div className="flex-1 border-r border-border py-2.5 text-center">
        <div className="text-[1.25rem] font-extrabold text-success">
          {totalRent.toLocaleString("de-DE")}€
        </div>
        <div className="text-[0.72rem] text-muted-foreground">
          Miete / Monat
        </div>
      </div>
      <div className="flex-1 border-r border-border py-2.5 text-center">
        <div className="text-[1.25rem] font-extrabold">
          {occupied}
          <span className="text-[0.95rem] font-normal text-muted-foreground">
            /{totalUnits}
          </span>
        </div>
        <div className="text-[0.72rem] text-muted-foreground">Vermietet</div>
      </div>
      <div className="flex-1 py-2.5 text-center">
        <div className="text-[1.25rem] font-extrabold">{propertyCount}</div>
        <div className="text-[0.72rem] text-muted-foreground">Objekte</div>
      </div>
    </div>
  );
}
