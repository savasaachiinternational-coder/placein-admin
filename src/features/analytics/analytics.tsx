"use client";

import { Breakdown } from "@/components/shared/breakdown";
import { Head } from "@/components/shared/head";
import { Series } from "@/components/shared/series";
import { Stat } from "@/components/shared/stat";
import { Gate, Metrics, Note, Table, Thumb } from "@/components/ui";
import type { View } from "@/config/routes";
import { useQuery } from "@/hooks/use-query";
import { clock, day } from "@/lib/format";

export function Analytics({ view, countryQuery }: { view: View; countryQuery: string }) {
  const staff = view === "analytics";
  const report = !staff && (view === "insights" || view === "audience");
  const state = useQuery(staff ? `/api/platform/analytics${countryQuery ? `?${countryQuery}` : ""}` : report ? "/api/dashboard/agency?report=1" : "/api/reels?pageSize=20");
  if (view === "audience") return <Gate state={state}>{(data) => {
    if (data.reporting === false) return <><Head code="22 / 22" title="Audience and engagement" sub="Followers and profile visits are kept apart from listing and reel results." /><Note>Reporting is turned off for this account. An owner can allow it from the agent’s permissions.</Note></>;
    const audience = data.audience || {};
    const listing = audience.listing || {};
    const reel = audience.reel || {};
    const rows = [...(data.topReels || data.data || [])].sort((a: any, b: any) => Number(b.plays || 0) - Number(a.plays || 0));
    const pct = (value: any) => value == null ? null : Math.round(Number(value) <= 1 ? Number(value) * 100 : Number(value));
    const total = (key: string) => rows.reduce((sum: number, row: any) => sum + Number(row[key] || 0), 0);
    const topPlays = Math.max(1, ...rows.map((row: any) => Number(row.plays || 0)));
    return <><Head code="22 / 22" title="Audience and engagement" sub="Followers and profile visits are kept apart from listing and reel results." />
      <Metrics><Stat icon="Users" title="Followers" value={Number(data.followers || 0).toLocaleString()} note={`${Number(data.newFollowers || 0).toLocaleString()} new this month`} /><Stat icon="UserRound" title="Profile opens" value={Number(audience.profileOpens || 0).toLocaleString()} note={`${Number(audience.newFollowersInWindow || 0).toLocaleString()} new follows in 30 days`} tone="purple" /><Stat icon="Eye" title="Listing views" value={Number(listing.views || 0).toLocaleString()} note={`${Number(listing.uniqueViewers || 0).toLocaleString()} unique viewers`} tone="green" /><Stat icon="CirclePlay" title="Reel plays" value={Number(reel.plays || total("plays") || 0).toLocaleString()} note="Not included in profile opens" tone="pink" /></Metrics>
      <Note>Profile opens count visits to an agent profile. Listing views, saves and enquiries stay on the property. Reel plays, watch time, likes and saves stay on the reel.</Note>
      <div className="grid two"><Series series={audience.followerSeries} label="New followers" field="followers" /><Series series={audience.followerSeries} label="Profile opens" field="profileOpens" /></div>
      <Metrics><Stat icon="Bookmark" title="Listing saves" value={Number(listing.saves || 0).toLocaleString()} note={`${Number(listing.shares || 0).toLocaleString()} listing shares`} /><Stat icon="MessageSquareText" title="Listing enquiries" value={Number(listing.enquiries || 0).toLocaleString()} note={`${Number(listing.viewings || 0).toLocaleString()} completed viewings`} tone="pink" /><Stat icon="Heart" title="Reel likes" value={Number(reel.likes || 0).toLocaleString()} note={`${Number(reel.saves || 0).toLocaleString()} reel saves`} tone="purple" /><Stat icon="Share2" title="Reel shares" value={Number(reel.shares || 0).toLocaleString()} note={clock(reel.watchTimeSec)} tone="green" /></Metrics>
      <Table columns={["#", "Reel", "Plays", "Watch time", "Completion", "Likes", "Saves", "Shares"]} rows={rows.map((row: any, index: number) => [
        <span key="rank" className={`rank${index < 3 ? " top" : ""}`}>{index + 1}</span>,
        <div className="who" key={row.id}><Thumb url={row.coverUrl} /><p><b>{row.caption}</b><small>{row.property?.title || "No property"} · {row.agent?.name || row.agency?.name || "—"}</small></p></div>,
        <span key="pl" className="cell-meter"><i style={{ width: `${(Number(row.plays || 0) / topPlays) * 100}%` }} /><b>{Number(row.plays || 0).toLocaleString()}</b></span>,
        <span key="wt" className="num">{clock(row.watchTimeSec)}</span>,
        pct(row.completionRate) == null ? "—" : <span key="cr" className="cell-meter green"><i style={{ width: `${pct(row.completionRate)}%` }} /><b>{pct(row.completionRate)}%</b></span>,
        Number(row.likes || 0), Number(row.saves || 0), Number(row.shares || 0),
      ])} />
    </>;
  }}</Gate>;
  if (view === "insights") return <Gate state={state}>{(data) => <><Head code="21 / 22" title="Performance analytics" sub="The same results, split by property, project and agent." /><Metrics><Stat icon="Eye" title="Reel plays" value={Number(data.reelPlays || 0).toLocaleString()} note={`${Number(data.completions || 0).toLocaleString()} finished watching`} /><Stat icon="Timer" title="Watch time" value={clock(data.watchTimeSec)} note="All plays combined" tone="purple" /><Stat icon="Heart" title="Likes and saves" value={`${Number(data.likes || 0).toLocaleString()} / ${Number(data.saves || 0).toLocaleString()}`} note={`${Number(data.shares || 0).toLocaleString()} shares`} tone="pink" /><Stat icon="CalendarCheck" title="Completed viewings" value={Number(data.confirmedViewings || 0).toLocaleString()} note={`${data.enquiriesThisMonth} enquiries this month`} tone="green" /></Metrics>{data.reporting === false ? <Note>Reporting is turned off for this account. An owner can allow it from the agent’s permissions.</Note> : <><Note>Views are listing opens. Watch time, likes and reel saves come from the reels on that listing. A person who opens two listings is counted once in each row.</Note><Breakdown title="By property" rows={data.breakdown?.byProperty} /><Breakdown title="By project" rows={data.breakdown?.byProject} /><Breakdown title="By agent" rows={data.breakdown?.byAgent} /></>}</>}</Gate>;
  return <Gate state={state}>{(data) => <><Head code="16 / 24" title="App usage and audience analytics" sub={`Period ${day(data.period.from)} to ${day(data.period.to)}. Last metric day ${day(data.sourceUpdatedAt)}.`} />
    <Note>{data.note} Downloads, accounts, login events and active users are separate measures. Comparison with a previous month is not shown because this feed has period totals only.</Note>
    <Metrics><Stat icon="Download" title="App downloads" value={(data.downloads.ios + data.downloads.android).toLocaleString()} note={`iOS ${data.downloads.ios.toLocaleString()} · Android ${data.downloads.android.toLocaleString()}`} /><Stat icon="UserPlus" title="Registrations" value={data.registrations.toLocaleString()} note="New accounts in the period" tone="purple" /><Stat icon="Activity" title="Active user days" value={data.activeUsers.toLocaleString()} note={`${data.guestUsers.toLocaleString()} estimated guest events`} tone="green" /><Stat icon="Clock" title="Avg session" value={clock(data.averageSessionSec)} note={`${data.logins.toLocaleString()} login events are separate`} tone="orange" /></Metrics>
    <Metrics><Stat icon="Eye" title="Property views" value={data.propertyViews.toLocaleString()} note="Thresholded, deduplicated" /><Stat icon="CirclePlay" title="Reel plays" value={data.reelPlays.toLocaleString()} note={`${data.completions.toLocaleString()} completions`} tone="purple" /><Stat icon="Heart" title="Likes" value={data.likes.toLocaleString()} note={`${data.saves.toLocaleString()} saves`} tone="pink" /><Stat icon="Timer" title="Watch time" value={clock(data.watchTimeSec)} note="Total across plays" /></Metrics>
    <Metrics><Stat icon="MessageSquareText" title="Enquiries" value={data.enquiries.toLocaleString()} note="From the app" tone="pink" /><Stat icon="FileText" title="Offers" value={data.offers.toLocaleString()} note="Submissions" tone="purple" /><Stat icon="CalendarCheck" title="Bookings" value={data.bookings.toLocaleString()} note="Appointment records" tone="green" /><Stat icon="Search" title="Searches" value={data.searches.toLocaleString()} note="Known automated traffic excluded" /></Metrics>
    <section className="card panel"><h2>Metric definitions</h2><Table columns={["Metric", "Definition", "Source"]} rows={data.definitions.map((row: any) => [row.title, row.definition, row.source])} /></section>
  </>}</Gate>;
}
