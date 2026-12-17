import { Link } from "wouter";
import {
  useGetCompanyProfile,
  useGetMe,
  useListGoals,
  useListValues,
} from "@workspace/api-client-react";
import { groupKeyForPosition } from "@/lib/roleGroups";

/**
 * Compass below the Basics — OpsFix Direction #2, items 3-4.
 * One Compass record per position, rendered below that position's Basics
 * steps on the same page. Compass is not a Basics step. Vision / values /
 * goals live here; company name/logo editing lives on the Compass page
 * (moved from the old wheel hub). Permission-gated: editing is owner/admin
 * only; Leadership and Managers pages are already owner-gated upstream.
 */
export default function CompassSection({
  positionId,
  positionLabel,
}: {
  positionId: string;
  positionLabel: string;
}) {
  const { data: me } = useGetMe();
  const { data: profile } = useGetCompanyProfile();
  const { data: values } = useListValues();
  const { data: goals } = useListGoals();
  const groupKey = groupKeyForPosition(positionId);
  const positionGoals = (goals ?? []).filter((g) => g.groupKey === groupKey);
  const canEdit = me?.role === "owner" || me?.role === "admin";

  return (
    <section
      id="compass"
      aria-label={`${positionLabel} Compass`}
      className="mt-10 rounded-2xl border bg-card px-5 py-5 shadow-sm"
    >
      <h2 className="font-serif text-2xl font-bold">Compass — {positionLabel}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Vision, values, and goals for this position. The Basics above are the
        process; Compass is the direction.
      </p>

      {profile?.vision ? (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Vision</h3>
          <p className="mt-1">{profile.vision}</p>
        </div>
      ) : null}
      {profile?.mission ? (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mission</h3>
          <p className="mt-1">{profile.mission}</p>
        </div>
      ) : null}

      {values && values.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Values</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {values.map((v) => (
              <li key={v.id}>
                <strong>{v.title}</strong>
                {v.description ? <> — {v.description}</> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {positionLabel} goals
        </h3>
        {positionGoals.length === 0 ? (
          <p className="mt-1 text-muted-foreground">
            No goals recorded for {positionLabel} yet.
          </p>
        ) : (
          <ul className="mt-1 space-y-2">
            {positionGoals.map((g) => (
              <li key={g.id} className="rounded-lg border px-3 py-2">
                <div className="font-medium">{g.title}</div>
                {g.description ? (
                  <div className="text-sm text-muted-foreground">{g.description}</div>
                ) : null}
                <div className="mt-1 text-xs text-muted-foreground">
                  {g.horizon} · {g.progress}%
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {canEdit ? (
        <p className="mt-4 text-sm">
          <Link href="/compass">
            <a className="font-semibold text-primary underline">
              Edit Compass (vision, values, goals, company name &amp; logo)
            </a>
          </Link>
        </p>
      ) : null}
    </section>
  );
}
