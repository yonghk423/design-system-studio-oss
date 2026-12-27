export const validPath = (f) =>
  !/(^|\/)(?:\.|node_modules\/|vendor\/|build\/|coverage\/|dist\/|public\/|storybook-static\/|out\/|__tests__\/)|\.(spec|test)\.[jt]sx?$/.test(
    f,
  ) && /\.(?:[jt]sx?|css|tokens\.json)$|(?:^|\/)tokens\.json$/i.test(f);
