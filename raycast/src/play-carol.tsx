import { Action, ActionPanel, Icon, List, showHUD, Keyboard } from "@raycast/api";
import { CAROLS, playCarol, stopCarols } from "./lib/carols";

export default function Command() {
  return (
    <List searchBarPlaceholder="Pick a carol…">
      {Object.entries(CAROLS).map(([k, c]) => (
        <List.Item
          key={k}
          title={c.title}
          icon={Icon.Music}
          subtitle="Music box · public domain"
          actions={
            <ActionPanel>
              <Action
                title="Play"
                icon={Icon.Play}
                onAction={async () => {
                  playCarol(k);
                  await showHUD(`🎵 ${c.title}`);
                }}
              />
              <Action
                title="Stop Music"
                icon={Icon.Stop}
                shortcut={Keyboard.Shortcut.Common.Pin}
                onAction={() => stopCarols()}
              />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
