import { fireEvent, render, screen } from "@testing-library/react-native";

import { Switch } from "@/components/form/switch";

describe("Switch", () => {
  it("dispara onValueChange ao alternar", async () => {
    const onValueChange = jest.fn();
    await render(<Switch value={false} onValueChange={onValueChange} />);

    await fireEvent(screen.getByRole("switch"), "valueChange", true);

    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});
