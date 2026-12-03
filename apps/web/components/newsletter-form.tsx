"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { shop } from "../lib/home";

export function NewsletterForm() {
  const [showShop, setShowShop] = useState(false);

  return (
    <form className="newsletter" onSubmit={(event) => {
      event.preventDefault();
      setShowShop(true);
      event.currentTarget.reset();
    }}>
      <label htmlFor="newsletter-email">Fii la curent cu noutățile!</label>
      <div>
        <input type="email" id="newsletter-email" name="email" aria-label="Adresa de email" autoComplete="email" placeholder="Adresa ta de email" required />
        <button type="submit" aria-label="Vezi opțiunea de abonare"><ArrowRight size={17} /></button>
      </div>
      <p role="status">{showShop && <>Abonarea se face pe <a href={shop + "/#newsletter"}>site-ul magazinului</a>.</>}</p>
    </form>
  );
}
