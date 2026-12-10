import { Phone } from 'lucide-react'

interface Props {
  shopName: string
  phone?:   string
}

export function ContactSection({ shopName, phone }: Props) {
  return (
    <section className="bg-black text-white py-14">
      <div className="max-w-3xl mx-auto px-4 text-center space-y-6">

        {/* Heading */}
        <h2 className="text-2xl font-black uppercase tracking-widest">
          Have Questions? Call Us Today!
        </h2>

        {/* Body */}
        <p className="text-gray-300 text-sm leading-relaxed max-w-xl mx-auto">
          At {shopName}, our aim is to provide each and every rider with expert advice and
          reliable cycling solutions. No matter if you need a hand with selecting the proper
          gear, product features, or checking your order and delivery info, our staff is only
          a phone call away. We believe that with the right advice, every ride can be made
          safer, smoother, and more enjoyable. Get in touch with genuine cycling specialists
          who comprehend your requirement and guide you to ride with confidence. Contact us
          now and receive effortless support with {shopName}.
        </p>

        {/* CTA */}
        {phone ? (
          <a
            href={`tel:${phone.replace(/\s+/g, '')}`}
            className="inline-flex items-center gap-2 px-8 py-4 bg-white text-black text-sm font-black uppercase tracking-widest hover:bg-gray-100 transition-colors"
          >
            <Phone size={16} />
            Call Us — {phone}
          </a>
        ) : (
          <span className="inline-flex items-center gap-2 px-8 py-4 bg-white/20 text-white/50 text-sm font-black uppercase tracking-widest cursor-default">
            <Phone size={16} />
            Phone not configured
          </span>
        )}

      </div>
    </section>
  )
}
