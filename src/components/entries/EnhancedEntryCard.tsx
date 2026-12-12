import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SavedEntry } from "@/types/dashboard";
import {
  FileText,
  Calendar,
  Clock,
  Edit,
  Trash2,
  Copy,
  Download,
  Eye,
  MoreHorizontal,
  Tag,
  Printer
} from "lucide-react";
import { printProfessionally } from "@/components/entries/ProfessionalPrintView";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { getCategoryConfig } from "@/utils/categoryConfig";
import { formatFieldValue, formatFieldName, metadataFields } from "@/utils/fieldFormatters";
import { getEntryIntelligenceSignals } from "@/utils/entryIntelligence";
import { fieldValueToText } from "@/utils/fieldValueGuards";

interface EnhancedEntryCardProps {
  entry: SavedEntry;
  onView?: (entry: SavedEntry) => void;
  onEdit?: (entry: SavedEntry) => void;
  onDelete?: (id: string) => void;
  onFill?: (entry: SavedEntry) => void;
  onUseAsTemplate?: (entry: SavedEntry) => void;
  onDownload?: (entry: SavedEntry) => void;
  onPrint?: (entry: SavedEntry) => void;
  variant?: "grid" | "list" | "compact";
  className?: string;
}

const EnhancedEntryCardComponent: React.FC<EnhancedEntryCardProps> = ({
  entry,
  onView,
  onEdit,
  onDelete,
  onFill,
  onUseAsTemplate,
  onDownload,
  onPrint,
  variant = "grid",
  className,
}) => {
  const handlePrint = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (onPrint) {
      onPrint(entry);
    } else {
      printProfessionally([entry], { title: entry.title, includeMetadata: true });
      toast.success("Print dialog opened");
    }
  };
  const category = entry.fields.category as string || "Personal";
  const config = getCategoryConfig(category);
  const CategoryIcon = config.icon;

  // Filter out metadata fields (using imported metadataFields)
  const displayFields = Object.entries(entry.fields)
    .filter(([key]) => !metadataFields.includes(key))
    .filter(([_, value]) => value !== null && value !== undefined && value !== "");

  // Sort fields by priority
  const sortedFields = displayFields.sort(([keyA], [keyB]) => {
    const priorityA = config.priorityFields.indexOf(keyA);
    const priorityB = config.priorityFields.indexOf(keyB);
    if (priorityA === -1 && priorityB === -1) return 0;
    if (priorityA === -1) return 1;
    if (priorityB === -1) return -1;
    return priorityA - priorityB;
  });

  // Get preview fields (first 3-4 based on variant)
  const maxPreviewFields = variant === "compact" ? 2 : variant === "list" ? 3 : 4;
  const previewFields = sortedFields.slice(0, maxPreviewFields);
  const remainingCount = sortedFields.length - maxPreviewFields;

  const hasFile = entry.fields.hasUploadedFile && entry.fields.fileName;
  const intelligence = getEntryIntelligenceSignals(entry);
  const summary = intelligence.summary;
  const tags = intelligence.tags.slice(0, 3);
  const linkedCount = intelligence.linkedCount;
  const actionItemCount = intelligence.actionItemCount;
  const reminderLikeCount = intelligence.reminderLikeCount;
  const isEnriched = intelligence.isEnriched;

  const createdDate = new Date(entry.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "flex items-center gap-3 p-3 rounded-lg border transition-all duration-200",
          "hover:shadow-md hover:border-primary/30 cursor-pointer",
          config.borderColor,
          className
        )}
        onClick={() => onView?.(entry)}
      >
        <div className={cn("p-2 rounded-lg", config.bgColor)}>
          <CategoryIcon className={cn("w-4 h-4", config.color)} />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-sm truncate">{entry.title}</h4>
          <p className="text-xs text-muted-foreground truncate">
            {previewFields.map(([k, v]) => formatFieldValue(k, v)).filter(Boolean).join(" • ")}
          </p>
        </div>
        <Badge variant="outline" className="text-xs shrink-0">
          {createdDate}
        </Badge>
      </div>
    );
  }

  if (variant === "list") {
    return (
      <div
        className={cn(
          "flex items-start gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl border transition-all duration-200",
          "hover:shadow-lg hover:border-primary/30",
          config.borderColor,
          className
        )}
      >
        <div className={cn("p-2 sm:p-3 rounded-xl shrink-0", config.bgColor)}>
          <CategoryIcon className={cn("w-5 h-5 sm:w-6 sm:h-6", config.color)} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <h3 className="font-semibold text-lg"><button type="button" onClick={() => onView?.(entry)} className="text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm">{entry.title}</button></h3>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <Badge variant="secondary" className={cn("text-xs", config.color, config.bgColor)}>
                  {category}
                </Badge>
                {isEnriched && (
                  <Badge variant="outline" className="text-xs border-primary/30 text-primary">
                    Smart
                  </Badge>
                )}
                {actionItemCount > 0 && (
                  <Badge variant="outline" className="text-xs">
                    {actionItemCount} action{actionItemCount > 1 ? 's' : ''}
                  </Badge>
                )}
                {linkedCount > 0 && (
                  <Badge variant="outline" className="text-xs">
                    {linkedCount} linked
                  </Badge>
                )}
                {reminderLikeCount > 0 && (
                  <Badge variant="outline" className="text-xs border-amber-300 text-amber-700">
                    Deadline
                  </Badge>
                )}
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {createdDate}
                </span>
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9" aria-label={`Actions for ${entry.title}`}>
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {onView && (
                  <DropdownMenuItem onClick={() => onView(entry)}>
                    <Eye className="w-4 h-4 mr-2" /> View Details
                  </DropdownMenuItem>
                )}
                {onEdit && (
                  <DropdownMenuItem onClick={() => onEdit(entry)}>
                    <Edit className="w-4 h-4 mr-2" /> Edit
                  </DropdownMenuItem>
                )}
                {onFill && (
                  <DropdownMenuItem onClick={() => onFill(entry)}>
                    <FileText className="w-4 h-4 mr-2" /> Fill Form
                  </DropdownMenuItem>
                )}
                {onUseAsTemplate && (
                  <DropdownMenuItem onClick={() => onUseAsTemplate(entry)}>
                    <Copy className="w-4 h-4 mr-2" /> Use as Template
                  </DropdownMenuItem>
                )}
                {hasFile && onDownload && (
                  <DropdownMenuItem onClick={() => onDownload(entry)}>
                    <Download className="w-4 h-4 mr-2" /> Download File
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => handlePrint()}>
                  <Printer className="w-4 h-4 mr-2" /> Print
                </DropdownMenuItem>
                {onDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => onDelete(entry.id)}
                      className="text-red-600 focus:text-red-600"
                    >
                      <Trash2 className="w-4 h-4 mr-2" /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {previewFields.map(([key, value]) => {
              const FieldIcon = config.fieldIcons[key] || Tag;
              const formattedValue = formatFieldValue(key, value);
              if (!formattedValue) return null;

              return (
                <div key={key} className={cn("flex items-start gap-2 text-sm min-w-0", (previewFields.length === 1 || ["content", "notes", "description"].includes(key)) && "sm:col-span-2")}>
                  <FieldIcon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  {!["content", "notes", "description"].includes(key) && <span className="text-muted-foreground">{formatFieldName(key)}:</span>}
                  <span className="text-foreground/85 line-clamp-2 break-words">{formattedValue}</span>
                </div>
              );
            })}
          </div>

          {summary && (
            <p className="text-sm text-muted-foreground mt-3 line-clamp-2">
              {summary}
            </p>
          )}

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {remainingCount > 0 && (
            <p className="text-xs text-muted-foreground mt-2">
              +{remainingCount} more field{remainingCount > 1 ? "s" : ""}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Grid variant (default)
  return (
    <Card
      className={cn(
        "group overflow-hidden transition-all duration-300",
        "hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1",
        "border-2",
        config.borderColor,
        className
      )}
    >
      {/* Header with gradient */}
      <div className={cn("px-4 py-3 border-b", config.bgColor, config.borderColor)}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={cn(
              "p-2.5 rounded-xl bg-background shadow-sm",
              "ring-2 ring-offset-1",
              config.borderColor
            )}>
              <CategoryIcon className={cn("w-5 h-5", config.color)} />
            </div>
            <div>
              <h3 className="font-semibold text-base line-clamp-1 group-hover:text-primary transition-colors">
                {entry.title}
              </h3>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <Badge
                  variant="secondary"
                  className={cn("text-xs px-2 py-0", config.color, "bg-background")}
                >
                  {category}
                </Badge>
                {isEnriched && (
                  <Badge variant="outline" className="text-xs px-2 py-0 border-primary/30 text-primary bg-background">
                    Smart
                  </Badge>
                )}
                {actionItemCount > 0 && (
                  <Badge variant="outline" className="text-xs px-2 py-0 bg-background">
                    {actionItemCount} action{actionItemCount > 1 ? 's' : ''}
                  </Badge>
                )}
                {reminderLikeCount > 0 && (
                  <Badge variant="outline" className="text-xs px-2 py-0 bg-background border-amber-300 text-amber-700">
                    Deadline
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
                aria-label={`Actions for ${entry.title}`}
              >
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {onView && (
                <DropdownMenuItem onClick={() => onView(entry)}>
                  <Eye className="w-4 h-4 mr-2" /> View Details
                </DropdownMenuItem>
              )}
              {onEdit && (
                <DropdownMenuItem onClick={() => onEdit(entry)}>
                  <Edit className="w-4 h-4 mr-2" /> Edit Entry
                </DropdownMenuItem>
              )}
              {onFill && (
                <DropdownMenuItem onClick={() => onFill(entry)}>
                  <FileText className="w-4 h-4 mr-2" /> Fill Form
                </DropdownMenuItem>
              )}
              {onUseAsTemplate && (
                <DropdownMenuItem onClick={() => onUseAsTemplate(entry)}>
                  <Copy className="w-4 h-4 mr-2" /> Use as Template
                </DropdownMenuItem>
              )}
              {hasFile && onDownload && (
                <DropdownMenuItem onClick={() => onDownload(entry)}>
                  <Download className="w-4 h-4 mr-2" /> Download File
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => handlePrint()}>
                <Printer className="w-4 h-4 mr-2" /> Print
              </DropdownMenuItem>
              {onDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => onDelete(entry.id)}
                    className="text-red-600 focus:text-red-600 focus:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4 mr-2" /> Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <CardContent className="p-4">
        {/* Fields */}
        <div className="space-y-2.5">
          {previewFields.map(([key, value]) => {
            const FieldIcon = config.fieldIcons[key] || Tag;
            const formattedValue = formatFieldValue(key, value);
            if (!formattedValue) return null;

            return (
              <div
                key={key}
                className="flex items-start gap-2 text-sm"
              >
                <FieldIcon className={cn("w-4 h-4 mt-0.5 shrink-0", config.color)} />
                <div className="min-w-0 flex-1">
                  <span className="text-muted-foreground text-xs uppercase tracking-wide">
                    {formatFieldName(key)}
                  </span>
                  <p className="font-medium text-foreground line-clamp-2">
                    {formattedValue}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {summary && (
          <p className="text-sm text-muted-foreground mt-3 line-clamp-2">
            {summary}
          </p>
        )}

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        {remainingCount > 0 && (
          <p className="text-xs text-muted-foreground mt-3 pt-3 border-t">
            +{remainingCount} more field{remainingCount > 1 ? "s" : ""}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between mt-4 pt-3 border-t">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>{createdDate}</span>
          </div>

          {hasFile && (
            <Badge variant="outline" className="text-xs gap-1">
              <FileText className="w-3 h-3" />
              {fieldValueToText(entry.fields.fileName)}
            </Badge>
          )}
        </div>

        {/* Quick Actions on Hover */}
        <div className="flex gap-2 mt-3">
          {onView && (
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-8"
              onClick={() => onView(entry)}
            >
              <Eye className="w-3.5 h-3.5 mr-1" />
              View
            </Button>
          )}
          {onEdit && (
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-8"
              onClick={() => onEdit(entry)}
            >
              <Edit className="w-3.5 h-3.5 mr-1" />
              Edit
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-purple-600 hover:text-purple-700"
            onClick={handlePrint}
          >
            <Printer className="w-3.5 h-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

// Memoized component to prevent unnecessary re-renders
export const EnhancedEntryCard = React.memo(EnhancedEntryCardComponent, (prevProps, nextProps) => {
  // Only re-render if the entry data or variant changes
  return (
    prevProps.entry.id === nextProps.entry.id &&
    prevProps.entry.updatedAt === nextProps.entry.updatedAt &&
    prevProps.variant === nextProps.variant &&
    prevProps.className === nextProps.className
  );
});

export default EnhancedEntryCard;
