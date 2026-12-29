import { PrismaService } from '../../config/database/prisma.service';

export function getTashkentDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export async function recordDailyActivity(
  prisma: PrismaService,
  userId: number,
  activityKey: string,
  referenceId = '',
  amount = 1,
  oncePerReference = false,
) {
  const dateKey = getTashkentDateKey();
  return prisma.userDailyActivity.upsert({
    where: {
      user_id_date_key_activity_key_reference_id: {
        user_id: userId,
        date_key: dateKey,
        activity_key: activityKey,
        reference_id: referenceId,
      },
    },
    create: {
      user_id: userId,
      date_key: dateKey,
      activity_key: activityKey,
      reference_id: referenceId,
      count: amount,
      updated_at: new Date(),
    },
    update: oncePerReference
      ? { count: amount }
      : { count: { increment: amount } },
  });
}
