export const BookingNotice = ({
  children,
  title,
}: {
  children: string;
  title: string;
}) => (
  <div className="flex flex-col gap-1 rounded-xl border border-dashed px-4 py-6 text-center">
    <h2 className="text-base font-semibold">{title}</h2>
    <p className="text-muted-foreground text-sm">{children}</p>
  </div>
);
