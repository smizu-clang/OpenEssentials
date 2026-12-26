import type { Player } from "@minecraft/server";
import {
  ActionFormData,
  FormCancelationReason,
  MessageFormData,
  ModalFormData,
} from "@minecraft/server-ui";
import { ErrorHandler } from "./errors.js";

type Form = ActionFormData | ModalFormData | MessageFormData;
type Response<F extends Form> = Awaited<ReturnType<F["show"]>>;

export type FormResult<T> =
  | { status: "submitted"; response: T }
  | { status: "cancelled" | "busy" | "error" };

export class UIManager {
  private readonly open = new Set<string>();
  constructor(private readonly errors: ErrorHandler) {}

  action(): ActionFormData {
    return new ActionFormData();
  }
  modal(): ModalFormData {
    return new ModalFormData();
  }
  message(): MessageFormData {
    return new MessageFormData();
  }

  async show<F extends Form>(
    player: Player,
    form: F,
    feature: string,
  ): Promise<FormResult<Response<F>>> {
    const id = player.id;
    if (this.open.has(id)) return { status: "busy" };
    this.open.add(id);
    try {
      const response = (await form.show(player)) as Response<F>;
      if (response.canceled) {
        return {
          status:
            response.cancelationReason === FormCancelationReason.UserBusy
              ? "busy"
              : "cancelled",
        };
      }
      return { status: "submitted", response };
    } catch (error) {
      this.errors.report(feature, "show form", error);
      return { status: "error" };
    } finally {
      this.open.delete(id);
    }
  }
}
