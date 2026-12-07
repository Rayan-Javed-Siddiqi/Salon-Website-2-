import type { Metadata } from "next";
import Link from "next/link";
import { StyleLab } from "../../components/style-lab";

export const metadata: Metadata = {
  title: "Style Lab",
  description:
    "Compare preset hairstyles on different face shapes before booking at Global Hair Saloon.",
};

export default function StyleLabPage() {
  return (
    <main className="style-lab">
      <header className="style-lab-header">
        <Link className="style-lab-brand" href="/">
          <span className="gem" aria-hidden="true" />
          Global Hair Saloon
        </Link>
        <Link className="style-lab-back" href="/#style-lab">
          ← Back to salon
        </Link>
      </header>
      <StyleLab />
    </main>
  );
}
