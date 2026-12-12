import KanakuClient from "../../kanaku-client";

export function generateStaticParams() {
  return [[], ["boats"], ["subscriptions"], ["coupons"], ["referrals"], ["team"], ["audit"], ["reports"], ["system"]].map(section => ({ section }));
}

export default function StaffPage() {
  return <KanakuClient />;
}
