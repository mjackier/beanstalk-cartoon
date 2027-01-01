// Which OpenAI models the site uses. OpenAI shuts old models down, and a retired name may still be
// saved in the server's settings, so retired names are swapped for the replacement OpenAI names:
//   gpt-image-1.5 and older: shut down by 2026-12-01; gpt-image-2: 2027-02-10; gpt-4.1(-mini): 2027-01-14
// https://developers.openai.com/api/docs/deprecations
const IMAGE = "gpt-image-2.6-flare"; // the fast one: a book has 60 seconds
const VISION = "gpt-6-luna";

const retiredImage = /^(gpt-image-1|gpt-image-2(-\d{4}|$)|dall-e|chatgpt-image)/;
const retiredVision = /^(gpt-4o|gpt-4\.1)/;

const pick = (wanted, retired, current) => (wanted && !retired.test(wanted) ? wanted : current);
export const imageModel = (wanted) => pick(wanted || process.env.OPENAI_IMAGE_MODEL, retiredImage, IMAGE);
export const visionModel = (wanted) => pick(wanted || process.env.OPENAI_VISION_MODEL, retiredVision, VISION);
