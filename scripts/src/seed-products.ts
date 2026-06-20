import { getUncachableStripeClient } from "./stripeClient";

const PLAN_NAME = "Business OS";
const MONTHLY_PRICE_CENTS = 4700;
const CURRENCY = "usd";

/**
 * Idempotently ensures a single "Business OS" subscription product exists in
 * Stripe with a $47/month recurring price. Safe to run multiple times -- it
 * reuses an existing matching product/price instead of creating duplicates.
 */
async function main() {
  const stripe = await getUncachableStripeClient();

  const existingProducts = await stripe.products.search({
    query: `name:'${PLAN_NAME}' AND active:'true'`,
  });

  let product = existingProducts.data[0];
  if (product) {
    console.log(`Reusing existing product ${product.id}`);
  } else {
    product = await stripe.products.create({
      name: PLAN_NAME,
      description: "Business OS subscription — full access for your team.",
    });
    console.log(`Created product ${product.id}`);
  }

  const prices = await stripe.prices.list({
    product: product.id,
    active: true,
    limit: 100,
  });

  const existingPrice = prices.data.find(
    (p) =>
      p.unit_amount === MONTHLY_PRICE_CENTS &&
      p.currency === CURRENCY &&
      p.recurring?.interval === "month",
  );

  let price = existingPrice;
  if (price) {
    console.log(`Reusing existing price ${price.id}`);
  } else {
    price = await stripe.prices.create({
      product: product.id,
      unit_amount: MONTHLY_PRICE_CENTS,
      currency: CURRENCY,
      recurring: { interval: "month" },
    });
    console.log(`Created price ${price.id}`);
  }

  console.log("\nDone.");
  console.log(`  Product: ${product.id} (${PLAN_NAME})`);
  console.log(
    `  Price:   ${price.id} ($${(MONTHLY_PRICE_CENTS / 100).toFixed(2)}/month)`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
