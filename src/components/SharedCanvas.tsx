'use client'

import { useState } from 'react'
import { Excalidraw, MainMenu } from '@excalidraw/excalidraw'
import type {
  AppState,
  ExcalidrawInitialDataState,
} from '@excalidraw/excalidraw/types'
import { Moon, Sun } from 'lucide-react'
import type { LoadedScene } from '@/lib/queries'
import { useTheme } from '@/lib/theme'
import '@excalidraw/excalidraw/index.css'

/**
 * A shared page, read-only.
 *
 * The editor is the same one the owner uses — view mode is Excalidraw's own,
 * so panning, zooming, selecting and exporting all keep working while nothing
 * can be changed. There is no autosave here and no session to save under.
 */
export function SharedCanvas({
  scene,
  title,
}: {
  scene: LoadedScene
  title: string
}) {
  const theme = useTheme((state) => state.theme)
  const toggleTheme = useTheme((state) => state.toggle)

  const [initialData] = useState<ExcalidrawInitialDataState>(() => ({
    elements: scene.scene.elements as ExcalidrawInitialDataState['elements'],
    appState: scene.scene.appState as Partial<AppState>,
    files: Object.fromEntries(scene.files.map((file) => [file.id, file])),
    scrollToContent: true,
  }))

  return (
    <div className="canvas-host">
      <Excalidraw
        initialData={initialData}
        viewModeEnabled
        theme={theme}
        name={title}
        UIOptions={{
          canvasActions: {
            loadScene: false,
            saveToActiveFile: false,
            clearCanvas: false,
            changeViewBackgroundColor: false,
            toggleTheme: false,
          },
        }}
      >
        <MainMenu>
          <MainMenu.DefaultItems.SaveAsImage />
          <MainMenu.DefaultItems.Export />
          <MainMenu.DefaultItems.SearchMenu />
          <MainMenu.Separator />
          <MainMenu.Item
            icon={
              theme === 'dark' ? (
                <Sun className="size-4" aria-hidden />
              ) : (
                <Moon className="size-4" aria-hidden />
              )
            }
            onSelect={toggleTheme}
          >
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </MainMenu.Item>
        </MainMenu>
      </Excalidraw>
    </div>
  )
}
