import { default as CompanyCardScripts } from "./company/companyCards";
import { setupResponsiveCardGridUtil } from "./utils/cardUtil";

export default function Card() {
  setupResponsiveCardGridUtil();
  CompanyCardScripts();
}
