"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Mic, Upload, Trash2, Play } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { PageHeader } from "@/components/dashboard/page-header"
import { Skeleton } from "@/components/ui/skeleton"

interface RecordingItem {
  id: string
  name: string
  mimeType: string
  sizeBytes: number
  createdAt: string
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function RecordingsPage() {
  const { toast } = useToast()
  const [recordings, setRecordings] = useState<RecordingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [name, setName] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    const res = await fetch("/api/recordings")
    const data = await res.json()
    setRecordings(data.recordings ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function upload(e: React.FormEvent) {
    e.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file) {
      toast({ title: "Choose an audio file first" })
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      if (name.trim()) fd.append("name", name.trim())
      const res = await fetch("/api/recordings", { method: "POST", body: fd })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Upload failed", description: data.error })
        return
      }
      toast({ title: "Recording uploaded", description: "You can now use it in call schedules." })
      setName("")
      if (fileRef.current) fileRef.current.value = ""
      load()
    } finally {
      setUploading(false)
    }
  }

  async function remove(id: string) {
    const res = await fetch(`/api/recordings/${id}`, { method: "DELETE" })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast({ title: "Could not delete recording", description: data.error })
      return
    }
    toast({ title: "Recording deleted" })
    load()
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Recordings" description="Your recorded voice for automated calls. At the scheduled time the system calls the member, plays this recording and cuts the call automatically." />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Upload className="h-4 w-4 text-primary" aria-hidden /> Upload a recording
          </CardTitle>
          <CardDescription>MP3, WAV, M4A, OGG or WEBM audio - up to 20 MB.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={upload} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="recname">Name (optional)</Label>
                <Input
                  id="recname"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Welcome message"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recfile">Audio file</Label>
                <Input id="recfile" type="file" ref={fileRef} accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm" required />
              </div>
            </div>
            <Button type="submit" disabled={uploading}>
              {uploading ? "Uploading..." : "Upload recording"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="skeleton-shimmer h-14" />
          <Skeleton className="skeleton-shimmer h-14" />
        </div>
      ) : recordings.length === 0 ? (
        <Card>
          <CardContent>
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Mic className="h-5 w-5 text-muted-foreground" aria-hidden />
            </span>
            <p className="font-medium">No recordings yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Upload your recorded voice to use it in call schedules.
            </p>
          </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recordings.map((r) => (
            <Card key={r.id}>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Mic className="h-4 w-4 text-primary shrink-0" aria-hidden /> {r.name}
                </CardTitle>
                <CardDescription>
                  {formatSize(r.sizeBytes)} - uploaded {new Date(r.createdAt).toLocaleDateString()}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <audio controls preload="none" className="w-full h-10" src={`/api/recordings/${r.id}/file`} />
                <div className="flex items-center gap-2">
                  <a href={`/api/recordings/${r.id}/file`} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="outline">
                      <Play className="mr-1 h-3.5 w-3.5" aria-hidden /> Open
                    </Button>
                  </a>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(r.id)}>
                    <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden /> Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
