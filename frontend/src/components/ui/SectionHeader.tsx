interface Props {
  title: string;
  subtitle?: string;
}

export function SectionHeader({ title, subtitle }: Props) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-bold text-udec-dark">{title}</h1>
      {subtitle && <p className="text-sm text-green-700 mt-1">{subtitle}</p>}
    </div>
  );
}

