"use client";

import { useState } from "react";
import { Mail, Phone, MapPin, Send, MessageSquare } from "lucide-react";
import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/site";

export default function ContactPage() {
  const [formData, setFormData] = useState({ name: "", email: "", subject: "", message: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    alert("Message sent successfully!");
  };

  return (
    <div className="flex min-h-screen flex-col">
      <div className="relative overflow-hidden bg-ink px-6 py-16 text-center text-white md:py-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(28,77,42,0.28),transparent_65%)]" />
        <p className="relative text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-soft">
          Lyrish support
        </p>
        <h1 className="relative mt-3 font-display text-4xl font-medium md:text-5xl">
          Contact us
        </h1>
        <p className="relative mx-auto mt-4 max-w-2xl text-sm text-white/70">
          Questions about a dress, fit, or order? We are here to help.
        </p>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 py-12 md:py-20 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <InfoCard icon={<Phone className="h-5 w-5 text-gold" />} title="Phone" value={SUPPORT_PHONE} note="Mon–Sat: 9am – 7pm" />
          <InfoCard icon={<Mail className="h-5 w-5 text-gold" />} title="Email" value={SUPPORT_EMAIL} note="We reply within a day" />
          <InfoCard icon={<MapPin className="h-5 w-5 text-gold" />} title="Location" value="Kerala, India" note="" />
        </div>

        <div className="border border-neutral-200 bg-surface p-8 shadow-glass md:p-12 lg:col-span-2">
          <div className="mb-8 flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-gold" />
            <h2 className="font-display text-2xl font-medium text-ink">Send a message</h2>
          </div>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <input
                required
                placeholder="Full name"
                className="w-full border border-neutral-200 bg-petal px-4 py-3 text-sm outline-none focus:border-gold"
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
              <input
                required
                type="email"
                placeholder="Email address"
                className="w-full border border-neutral-200 bg-petal px-4 py-3 text-sm outline-none focus:border-gold"
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <input
              placeholder="Subject"
              className="w-full border border-neutral-200 bg-petal px-4 py-3 text-sm outline-none focus:border-gold"
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
            />
            <textarea
              required
              rows={5}
              placeholder="How can we help you today?"
              className="w-full border border-neutral-200 bg-petal px-4 py-3 text-sm outline-none focus:border-gold"
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
            />
            <button
              type="submit"
              className="btn-metal inline-flex items-center justify-center gap-2 px-10 py-4 text-[12px] font-bold uppercase tracking-[0.14em]"
            >
              <Send className="h-4 w-4" /> Send message
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function InfoCard({
  icon,
  title,
  value,
  note,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  note: string;
}) {
  return (
    <div className="flex items-start gap-4 border border-neutral-200 bg-surface p-6">
      <div className="bg-blue-50 p-3">{icon}</div>
      <div>
        <h3 className="font-display text-lg text-ink">{title}</h3>
        <p className="mt-1 text-sm text-titanium-muted">{value}</p>
        {note && <p className="mt-1 text-xs text-titanium-muted/80">{note}</p>}
      </div>
    </div>
  );
}
