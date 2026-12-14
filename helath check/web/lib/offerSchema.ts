// Shared Merchant-listing / Product-snippet fields for checkup package schema.
// Only states what is true of the page: a bookable in-person service in
// Thailand. Return policy is "unspecified" because each hospital sets its own.
const BASE = "https://www.bangkoktopclinic.com";

export function productExtras(locale: string, hospitalName: string) {
  return {
    image: [`${BASE}/${locale}/opengraph-image`],
    brand: { "@type": "Brand", name: hospitalName },
  };
}

export function offerExtras() {
  return {
    priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
    itemCondition: "https://schema.org/NewCondition",
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "TH",
      returnPolicyCategory: "https://schema.org/MerchantReturnUnspecified",
    },
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "THB" },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: "TH" },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
        transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
      },
    },
  };
}
