const steps = [
  ["Choose your meal", "Pick lunch or dinner and add a thali to your cart."],
  ["Confirm your order", "Sign in, check your address and choose how to pay."],
  ["Track your delivery", "Open My Orders to see your order status."],
];

export function HowItWorksSection() {
  return (
    <section aria-labelledby="how-to-order" className="min-w-0 text-[#301b10]">
      <h2 id="how-to-order" className="text-2xl font-bold tracking-tight sm:text-3xl">How it works</h2>
      <ol className="mt-5 space-y-5">
        {steps.map(([title, description], index) => (
          <li key={title} className="relative flex gap-3">
            {index < steps.length - 1 && (
              <span aria-hidden="true" className="absolute -bottom-4 left-4 top-9 w-px bg-orange-200" />
            )}
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-bold text-orange-900">
              {index + 1}
            </span>
            <div className="pt-1">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-0.5 text-sm leading-5 text-stone-600">{description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
