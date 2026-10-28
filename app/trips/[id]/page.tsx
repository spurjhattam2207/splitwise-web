import { Suspense } from "react";
import { TripView } from "@/components/trip-view";

export default function TripPage({ params }: PageProps<"/trips/[id]">) {
  return (
    <Suspense>
      <Loaded params={params} />
    </Suspense>
  );
}

async function Loaded({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TripView id={id} />;
}
