export type VisionResult = {
  tips: string[];
  drill: string;
  source: "openai" | "mock";
};

const MOCK_SETS: VisionResult[] = [
  {
    tips: [
      "Nice plant foot — keep it next to the ball so your kick stays balanced.",
      "Your first touch looks soft. Try taking it a tiny step into space.",
      "Head up after your touch so you can see teammates!",
    ],
    drill: "Wall pop: 30 seconds each foot. Soft pass, soft receive, count clean ones.",
    source: "mock",
  },
  {
    tips: [
      "Love the body shape facing the play — that helps you decide faster.",
      "Follow through toward the target after you strike.",
      "Keep your arms out a little for balance when you turn.",
    ],
    drill: "Target shots: 10 tries. Plant foot beside the ball, eyes on the goal, follow through.",
    source: "mock",
  },
  {
    tips: [
      "Great energy! Stay light on your toes when you dribble.",
      "Push the ball with the outside of your foot for quicker turns.",
      "Look up between touches — you’re getting better at that!",
    ],
    drill: "Cone weave: 5 cones, smooth not rushed. Beat your last time by staying calm.",
    source: "mock",
  },
];

function mockFor(playerName: string): VisionResult {
  const pick = MOCK_SETS[Math.floor(Math.random() * MOCK_SETS.length)];
  return {
    ...pick,
    tips: pick.tips.map((t, i) => (i === 0 ? `${playerName}: ${t}` : t)),
    source: "mock",
  };
}

export async function analyzeSoccerClip(input: {
  playerName: string;
  framesBase64: string[];
  mimeTypes: string[];
}): Promise<VisionResult> {
  const key = process.env.OPENAI_API_KEY?.trim() ?? "";
  if (!key || input.framesBase64.length === 0) {
    return mockFor(input.playerName);
  }

  try {
    const content: unknown[] = [
      {
        type: "text",
        text: `You coach youth soccer for kids ages 9–10. Player: ${input.playerName}.
Watch these frames from a short private family clip.
Reply ONLY with JSON: {"tips":["...","...","..."],"drill":"..."}.
Rules: 2–3 short positive kid-friendly tips about plant foot, first touch, body shape, head up, or follow-through. One simple backyard drill. No criticism, no scores, no scary language.`,
      },
    ];
    input.framesBase64.slice(0, 3).forEach((b64, i) => {
      content.push({
        type: "image_url",
        image_url: {
          url: `data:${input.mimeTypes[i] || "image/jpeg"};base64,${b64}`,
        },
      });
    });

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "You are a warm youth soccer coach. JSON only.",
          },
          { role: "user", content },
        ],
        max_tokens: 400,
      }),
    });

    if (!res.ok) {
      return mockFor(input.playerName);
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(raw) as { tips?: string[]; drill?: string };
    const tips = (parsed.tips || []).filter(Boolean).slice(0, 3);
    if (tips.length < 2) return mockFor(input.playerName);
    return {
      tips,
      drill: parsed.drill || MOCK_SETS[0].drill,
      source: "openai",
    };
  } catch {
    return mockFor(input.playerName);
  }
}

/** Rough cost note for README: gpt-4o-mini vision ~$0.01–0.03 per short clip (2–3 frames). */
export const VISION_COST_NOTE =
  "About $0.01–0.03 per clip with gpt-4o-mini (2–3 still frames). Mock tips are free when OPENAI_API_KEY is unset.";
