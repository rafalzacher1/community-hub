import React from "react";
import { siteConfig } from "../config/site";
import Subscribe from "./ui/Subscribe";

export default function Footer() {
  const { footer, logos, name } = siteConfig;
  const linkGroups = footer.linkGroups;
  const showSocial = footer.social.length > 0;
  const addressLines = footer.address ?? [];

  return (
    <footer aria-labelledby="footer-heading" className="bg-gray-900">
      <h2 id="footer-heading" className="sr-only">
        Footer
      </h2>
      <div className="mx-auto max-w-7xl px-6 pb-8 pt-10 sm:pt-12 lg:px-8 lg:pt-16">
        <div className="flex flex-col items-center gap-10 md:gap-12 md:w-full lg:flex-row lg:items-start lg:justify-between lg:gap-16">
          <div
            className={`grid w-full max-w-md gap-8 text-center md:max-w-full lg:flex-1 lg:text-left ${
              linkGroups.length === 1
                ? "grid-cols-1"
                : linkGroups.length === 2
                  ? "grid-cols-2 md:grid-cols-2"
                  : "grid-cols-2 md:grid-cols-3"
            }`}
          >
            {linkGroups.map((group) => (
              <div key={group.title}>
                <h3 className="text-sm font-semibold leading-6 text-white">{group.title}</h3>
                <ul role="list" className="mt-6 space-y-4">
                  {group.links.map((item) => (
                    <li key={item.name}>
                      <a href={item.href} className="text-sm leading-6 text-gray-300 hover:text-white">
                        {item.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="w-full max-w-md text-center lg:max-w-sm lg:text-left">
            <img className="mx-auto h-10 w-auto lg:mx-0" src={logos.footer} alt={name} />
            <p className="mt-4 text-sm leading-6 text-gray-300">{footer.blurb}</p>
            <div className="mt-8">
              <Subscribe />
            </div>
            {addressLines.length > 0 && (
              <div className="mt-8 text-center md:text-left">
                <h3 className="text-sm font-semibold leading-6 text-white">Address</h3>
                {addressLines.map((line) => (
                  <p key={line} className="mt-2 text-sm leading-6 text-gray-300">
                    {line}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center border-t border-white/10 pt-8 text-center sm:mt-10 lg:mt-12 lg:flex-row lg:justify-between lg:text-left">
          {showSocial && (
            <div className="flex space-x-6 lg:order-2">
              {footer.social.map((item) => (
                <a key={item.name} href={item.href} className="text-gray-500 hover:text-gray-400">
                  <span className="sr-only">{item.name}</span>
                  <span className="text-sm text-gray-400">{item.name}</span>
                </a>
              ))}
            </div>
          )}
          <p className={`text-xs leading-5 text-gray-400 lg:order-1 ${showSocial ? "mt-8 lg:mt-0" : ""}`}>
            {footer.copyright}
          </p>
        </div>
      </div>
    </footer>
  );
}