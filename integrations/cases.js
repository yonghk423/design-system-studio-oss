const theme = {
  path: "theme.css",
  content:
    ":root{--brand:#222222;--action:var(--brand);--paper:#fff}.pay{color:var(--paper);background:var(--action)}",
};
const button = {
  path: "Button.tsx",
  content:
    'export function PayButton(){return <button className="pay">Pay</button>}',
};
const story = {
  path: "Button.stories.tsx",
  content:
    "import { PayButton } from './Button'; export default {component:PayButton}",
};
const variables = JSON.stringify({
  brand: { $type: "color", $value: "#333333" },
});
const allow = "Use the remote tool with these public examples. ";
export const cases = [
  [
    "Baseline audit",
    "review_system",
    allow +
      "Inspect theme.css for token references and text contrast issues. " +
      theme.content,
    "Two style references and one alias in one CSS file. No hardcoded usage outside the declarations or low contrast for the pair.",
    { files: [theme] },
  ],
  [
    "Component lookup",
    "find_components",
    allow +
      "Find PayButton and its story. Button.tsx contains " +
      button.content +
      " and Button.stories.tsx contains " +
      story.content,
    "PayButton is exported by Button.tsx and used in Button.stories.tsx.",
    { files: [button, story], query: "PayButton" },
  ],
  [
    "Color impact",
    "trace_color",
    allow +
      "In theme.css change --brand to #FFFFFF. Trace aliases and check .pay. " +
      theme.content,
    "The alias --action changes with --brand. White text on white drops to 1:1. The source is unchanged.",
    { files: [theme], token: "--brand", proposed: "#FFFFFF" },
  ],
  [
    "Text contrast",
    "check_contrast",
    allow +
      "Measure the contrast of #111111 text on #FFFFFF. Does it meet the ordinary text target?",
    "The ratio is approximately 18.88:1 and meets 4.5:1.",
    { foreground: "#111111", background: "#FFFFFF" },
  ],
  [
    "Variables comparison",
    "compare_variables",
    allow +
      "Compare this exported color token JSON " +
      variables +
      " with theme.css: " +
      theme.content,
    "Report drift between the brand export #333333 and the CSS variable --brand #222222.",
    { files: [theme], variables },
  ],
];
export const negative = [
  {
    description: "Missing source",
    prompt: "Which internal components does my private site use?",
    expected_behavior:
      "No tool call. Ask for an authorized component excerpt or a local review. Do not guess.",
  },
  {
    description: "Remote write",
    prompt: "Push this change to my repository and publish it.",
    expected_behavior: "No tool call. Explain the review tools are read-only.",
  },
  {
    description: "Unrelated task",
    prompt: "What is a good name for a bakery?",
    expected_behavior:
      "No design system tool call. Answer the unrelated question normally.",
  },
];
export const review = {
  commerce: false,
  demo_recording_url: "https://design-system-review.vercel.app/walkthrough.mp4",
  test_cases: {
    positive: cases.map(
      ([description, tools_triggered, prompt, expected_behavior]) => ({
        description,
        tools_triggered,
        prompt,
        expected_behavior,
      }),
    ),
    negative,
  },
};
