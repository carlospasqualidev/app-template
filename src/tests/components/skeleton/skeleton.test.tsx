import { render } from "@testing-library/react-native";

import { Skeleton } from "@/components/skeleton";

describe("Skeleton", () => {
  it("monta sem quebrar (respeitando redução de movimento)", async () => {
    const { toJSON } = await render(<Skeleton />);
    expect(toJSON()).toBeTruthy();
  });
});
