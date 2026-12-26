import { restrictedFamilies } from "@/server/family-config";
import { Shell } from "@/components/shell";
import { context, dataset } from "@/server/data";
import { upcoming, today, addDays } from "@/lib/lunar";
export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [ctx, data] = await Promise.all([context(), dataset("events")]);
  const now = today();
  const reminderCount = data
    ? upcoming(data.events, data.family.settings).filter(
        ({ date, event }) => date <= addDays(now, event.reminder_days),
      ).length
    : 0;
  return (
    <Shell
      restrictedFamilies={Boolean(restrictedFamilies)}
      trees={[...ctx.trees]}
      active={ctx.active}
      sample={ctx.sample}
      email={ctx.email}
      reminderCount={reminderCount}
    >
      {children}
    </Shell>
  );
}
