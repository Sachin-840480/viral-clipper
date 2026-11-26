/* eslint-disable @next/next/no-img-element */
// "Follow the creator" promo: Sachin on YouTube, Instagram, and GitHub.

const PROMOS = [
	{
		name: "YouTube",
		handle: "@indianpc8602",
		href: "https://www.youtube.com/@indianpc8602",
		cta: "Subscribe on YouTube",
		button: "bg-red-600 hover:bg-red-500",
		ring: "hover:border-red-500/50",
	},
	{
		name: "Instagram",
		handle: "@sachin_840480",
		href: "https://www.instagram.com/sachin_840480/",
		cta: "Follow on Instagram",
		button: "bg-gradient-to-r from-amber-500 via-pink-500 to-purple-600 hover:opacity-90",
		ring: "hover:border-pink-500/50",
	},
	{
		name: "GitHub",
		handle: "Sachin-840480",
		href: "https://github.com/Sachin-840480",
		cta: "View on GitHub",
		button: "bg-zinc-700 hover:bg-zinc-600",
		ring: "hover:border-zinc-500/50",
	},
];

export function CreatorPromo() {
	return (
		<section className="space-y-4" aria-labelledby="creator-promo-title">
			<div className="text-center space-y-1">
				<h2
					id="creator-promo-title"
					className="text-lg font-bold text-zinc-100"
				>
					Created by Sachin
				</h2>
				<p className="text-xs text-zinc-400">
					Follow Sachin for more videos and projects.
				</p>
			</div>
			<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
				{PROMOS.map((p) => (
					<a
						key={p.name}
						href={p.href}
						target="_blank"
						rel="noopener noreferrer"
						aria-label={`${p.cta} (${p.handle})`}
						className={`group block rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 transition-colors ${p.ring}`}
					>
						<div className="flex items-center justify-between gap-3">
							<div>
								<p className="text-xs uppercase tracking-wider text-zinc-500">
									{p.name}
								</p>
								<p className="text-sm font-semibold text-zinc-200">
									{p.handle}
								</p>
							</div>
							<span
								className={`px-3 py-1.5 rounded-lg text-xs font-bold text-white ${p.button}`}
							>
								{p.cta}
							</span>
						</div>
					</a>
				))}
			</div>
		</section>
	);
}
