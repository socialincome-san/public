type StoryblokBridgeEvent = {
	// The editor's unsaved story, only validated by the server action it is sent to.
	story?: unknown;
};

type StoryblokBridgeInstance = {
	on: (events: string | string[], handler: (event: StoryblokBridgeEvent) => void) => void;
};

type StoryblokBridgeConstructor = new (config?: { resolveRelations?: string[] }) => StoryblokBridgeInstance;

declare global {
	interface Window {
		StoryblokBridge: StoryblokBridgeConstructor;
		storyblokRegisterEvent: (cb: () => void) => void;
	}
}

export {};
